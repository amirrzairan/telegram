'use strict';
const { db, event } = require('./db');
const tg = require('./telegram');
const whatsapp = require('./whatsapp');

async function publishPost(postId) {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId);
  if (!post) throw new Error('پست یافت نشد');
  const channel = db.prepare('SELECT * FROM channels WHERE id = ?').get(post.channel_id);
  if (!channel) throw new Error('کانال یافت نشد');
  const bot = db.prepare('SELECT * FROM bots WHERE id = ?').get(post.bot_id || channel.bot_id);
  if (!bot) throw new Error('ربات متصل به کانال یافت نشد');
  try {
    const result = await tg.sendMedia(bot.token, channel.chat_id, { text: post.content, mediaUrl: post.media_url });
    db.prepare(`UPDATE posts SET status = 'published', published_at = datetime('now'), telegram_message_id = ?, error = '', updated_at = datetime('now') WHERE id = ?`)
      .run(String(result.message_id), post.id);
    event('post_published', 'post', post.id, { channel: channel.title });
    return db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id);
  } catch (err) {
    db.prepare("UPDATE posts SET status = 'failed', error = ?, updated_at = datetime('now') WHERE id = ?").run(err.message, post.id);
    throw new Error(`انتشار ناموفق بود: ${err.message}`);
  }
}

async function processDuePosts() {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const due = db.prepare("SELECT id FROM posts WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= ?").all(now);
  for (const row of due) {
    try { await publishPost(row.id); console.log(`[scheduler] post ${row.id} published`); }
    catch (err) { console.error(`[scheduler] post ${row.id} failed: ${err.message}`); }
  }
  return due.length;
}

async function processDueCampaigns() {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const due = db.prepare("SELECT id FROM campaigns WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= ?").all(now);
  for (const row of due) {
    try { await runCampaign(row.id); console.log(`[scheduler] campaign ${row.id} sent`); }
    catch (err) { console.error(`[scheduler] campaign ${row.id} failed: ${err.message}`); }
  }
  return due.length;
}

function audienceQuery(audience) {
  const base = 'SELECT * FROM users WHERE status = ?';
  if (audience === 'with_phone') return { sql: `${base} AND phone IS NOT NULL AND phone != ''`, params: ['active'] };
  if (audience === 'vip' || audience === 'tagged') return { sql: `${base} AND tags != ''`, params: ['active'] };
  return { sql: base, params: ['active'] };
}

async function runCampaign(campaignId) {
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId);
  if (!campaign) throw new Error('کمپین یافت نشد');
  const { sql, params } = audienceQuery(campaign.audience);
  const users = db.prepare(sql).all(...params);
  db.prepare("UPDATE campaigns SET status = 'sending', total = ?, updated_at = datetime('now') WHERE id = ?").run(users.length, campaign.id);

  let sent = 0, failed = 0;
  const logStmt = db.prepare('INSERT INTO broadcast_logs (campaign_id, user_id, recipient, status, error) VALUES (?, ?, ?, ?, ?)');

  if (campaign.channel === 'telegram') {
    const bot = db.prepare("SELECT * FROM bots WHERE enabled = 1 ORDER BY id LIMIT 1").get();
    for (const user of users) {
      if (!user.phone) { failed++; logStmt.run(campaign.id, user.id, '', 'failed', 'شماره/آیدی ندارد'); continue; }
      try {
        if (!bot) throw new Error('ربات فعالی وجود ندارد');
        const chatId = String(user.phone).startsWith('@') || /^-?\d+$/.test(String(user.phone)) ? user.phone : `@${user.phone.replace(/^@/, '')}`;
        const text = campaign.message.replace(/\{\{name\}\}/g, user.name || 'دوست عزیز');
        await tg.sendMessage(bot.token, chatId, text);
        sent++; logStmt.run(campaign.id, user.id, chatId, 'sent', '');
      } catch (err) { failed++; logStmt.run(campaign.id, user.id, user.phone, 'failed', err.message); }
    }
  } else if (campaign.channel === 'whatsapp') {
    const session = whatsapp.activeSession();
    for (const user of users) {
      if (!user.phone) { failed++; logStmt.run(campaign.id, user.id, '', 'failed', 'شماره ندارد'); continue; }
      try {
        if (!session) throw new Error('هیچ سشن واتساپ متصلی وجود ندارد');
        const text = campaign.message.replace(/\{\{name\}\}/g, user.name || 'دوست عزیز');
        await whatsapp.sendText(session.id, user.phone, text);
        sent++; logStmt.run(campaign.id, user.id, user.phone, 'sent', '');
      } catch (err) { failed++; logStmt.run(campaign.id, user.id, user.phone, 'failed', err.message); }
    }
  } else {
    // SMS / generic: mark as queued for external provider
    for (const user of users) { sent++; logStmt.run(campaign.id, user.id, user.phone || user.email || '', 'queued', ''); }
  }

  db.prepare("UPDATE campaigns SET status = 'sent', sent = ?, failed = ?, sent_at = datetime('now'), updated_at = datetime('now') WHERE id = ?")
    .run(sent, failed, campaign.id);
  event('campaign_sent', 'campaign', campaign.id, { sent, failed, total: users.length });
  return db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaign.id);
}

let timer = null;
function start() {
  if (timer) return;
  timer = setInterval(async () => {
    try { await processDuePosts(); } catch (err) { console.error('[scheduler posts]', err.message); }
    try { await processDueCampaigns(); } catch (err) { console.error('[scheduler campaigns]', err.message); }
  }, 30000);
  timer.unref?.();
}

module.exports = { publishPost, runCampaign, processDuePosts, processDueCampaigns, start };
