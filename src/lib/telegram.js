'use strict';
const { request } = require('./http');
const { db, event } = require('./db');

const API = 'https://api.telegram.org';

async function call(botToken, method, payload = {}) {
  if (!botToken) throw new Error('توکن ربات تنظیم نشده است');
  const res = await request(`${API}/bot${botToken}/${method}`, { method: 'POST', body: payload, timeout: 30000 });
  if (!res.ok || res.data?.ok === false) {
    const desc = res.data?.description || `Telegram API error (${res.status})`;
    const err = new Error(desc);
    err.code = res.data?.error_code || res.status;
    throw err;
  }
  return res.data.result;
}

async function getMe(botToken) { return call(botToken, 'getMe'); }

async function setWebhook(botToken, url, secretToken) {
  return call(botToken, 'setWebhook', { url, secret_token: secretToken, allowed_updates: ['message', 'callback_query', 'channel_post', 'my_chat_member'] });
}

async function deleteWebhook(botToken) { return call(botToken, 'deleteWebhook'); }
async function getWebhookInfo(botToken) { return call(botToken, 'getWebhookInfo'); }

async function sendMessage(botToken, chatId, text, extra = {}) {
  return call(botToken, 'sendMessage', {
    chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra,
  });
}

async function sendPhoto(botToken, chatId, photo, caption = '', extra = {}) {
  return call(botToken, 'sendPhoto', { chat_id: chatId, photo, caption, parse_mode: 'HTML', ...extra });
}

async function sendMedia(botToken, chatId, { text, mediaUrl }) {
  if (mediaUrl && /\.(jpe?g|png|webp|gif)$/i.test(mediaUrl.split('?')[0])) {
    return sendPhoto(botToken, chatId, mediaUrl, text);
  }
  return sendMessage(botToken, chatId, text);
}

async function getChat(botToken, chatId) { return call(botToken, 'getChat', { chat_id: chatId }); }
async function getChatMemberCount(botToken, chatId) { return call(botToken, 'getChatMemberCount', { chat_id: chatId }); }
async function getUpdates(botToken, offset = 0) { return call(botToken, 'getUpdates', { offset, timeout: 0, limit: 100 }); }

/**
 * Handles an incoming Telegram update: auto replies + saving messages.
 */
async function handleUpdate(bot, update) {
  const msg = update.message || update.channel_post;
  if (!msg) return { handled: false };
  const chatId = String(msg.chat.id);
  const text = msg.text || msg.caption || '';
  db.prepare('INSERT INTO messages (bot_id, chat_id, direction, text, telegram_message_id) VALUES (?, ?, ?, ?, ?)')
    .run(bot.id, chatId, 'in', text, String(msg.message_id));
  event('telegram_message_in', 'bot', bot.id, { chatId });

  const rules = db.prepare('SELECT * FROM auto_replies WHERE enabled = 1 AND (bot_id = ? OR bot_id IS NULL) ORDER BY id DESC').all(bot.id);
  const normalize = (value) => String(value).normalize('NFKC').toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u064b-\u065f\u0670\u200c\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();
  const lower = normalize(text);
  let ruleMatched = false;
  for (const rule of rules) {
    const trigger = normalize(rule.trigger_text);
    if (!trigger) continue;
    const matched = rule.match_type === 'exact' ? lower.trim() === trigger.trim()
      : rule.match_type === 'starts' ? lower.startsWith(trigger)
      : lower.includes(trigger);
    if (!matched) continue;
    ruleMatched = true;
    try {
      await sendMessage(bot.token, chatId, rule.reply_text, { parse_mode: null, reply_to_message_id: msg.message_id });
      db.prepare('UPDATE auto_replies SET hits = hits + 1 WHERE id = ?').run(rule.id);
      db.prepare('INSERT INTO messages (bot_id, chat_id, direction, text) VALUES (?, ?, ?, ?)')
        .run(bot.id, chatId, 'out', rule.reply_text);
    } catch (err) { console.error('[auto-reply]', err.message); }
    break;
  }
  // AI is opt-in and limited to private, unmatched text messages.
  if (!ruleMatched && msg.chat.type === 'private' && msg.text) {
    try {
      const reply = await require('./ai-reply').answer(text);
      if (reply) {
        await sendMessage(bot.token, chatId, reply, { parse_mode: null, reply_to_message_id: msg.message_id });
        db.prepare('INSERT INTO messages (bot_id, chat_id, direction, text) VALUES (?, ?, ?, ?)').run(bot.id, chatId, 'out', reply);
        event('ai_reply_sent', 'bot', bot.id);
      }
    } catch (err) { console.error('[ai-reply]', err.message); }
  }
  return { handled: true, chatId };
}

module.exports = { call, getMe, setWebhook, deleteWebhook, getWebhookInfo, sendMessage, sendPhoto, sendMedia, getChat, getChatMemberCount, getUpdates, handleUpdate };
