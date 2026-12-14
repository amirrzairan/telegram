'use strict';
// Each bot has its own Telegram update stream and therefore its own offset.
// A tick is never allowed to overlap another one in this process.
function createPoller({ listBots, getUpdates, handleUpdate, enabled = true, intervalMs = 3000, log = console }) {
  const offsets = new Map();
  const status = new Map();
  let running = false;
  let timer;
  async function tick() {
    if (!enabled || running) return;
    running = true;
    try {
      const bots = listBots();
      for (const bot of bots) {
        try {
          const updates = await getUpdates(bot.token, offsets.get(bot.id) || 0);
          for (const update of updates) {
            await handleUpdate(bot, update);
            offsets.set(bot.id, update.update_id + 1);
          }
          status.set(bot.id, { ok: true, checked_at: new Date().toISOString() });
        } catch (err) {
          // Telegram errors may include network details; do not expose the token.
          status.set(bot.id, { ok: false, checked_at: new Date().toISOString() });
          log.error(`[telegram polling] bot ${bot.id}: دریافت پیام ناموفق بود؛ اتصال تلگرام یا وبهوک را بررسی کنید.`);
        }
      }
    } finally { running = false; }
  }
  return {
    enabled,
    tick,
    status: (id) => status.get(Number(id)) || null,
    start() { if (!enabled || timer) return; void tick(); timer = setInterval(() => { void tick(); }, intervalMs); timer.unref?.(); },
    stop() { if (timer) clearInterval(timer); timer = null; },
  };
}
module.exports = { createPoller };
