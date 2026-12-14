#!/usr/bin/env node
'use strict';
/**
 * Seed demo data so the panel is not empty on first open.
 * Usage: node scripts/seed-demo.js   (or: npm run seed)
 */
process.env.DB_PATH = process.env.DB_PATH || require('node:path').join(__dirname, '..', 'data', 'app.db');
const { db, migrate, set } = require('../src/lib/db');

migrate();

const count = (t) => db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
if (count('users') > 0) {
  console.log('Demo data already exists — skipping.');
  process.exit(0);
}

const users = [
  ['علی رضایی', 'ali@example.com', '989121234567', 'user', 'active', 'vip,customer', 'manual'],
  ['سارا محمدی', 'sara@example.com', '989351112233', 'user', 'active', 'customer', 'instagram'],
  ['رضا کریمی', 'reza@example.com', '989121112222', 'operator', 'active', 'staff', 'manual'],
  ['مریم حسینی', 'maryam@example.com', '989123334444', 'user', 'active', 'lead', 'landing:course'],
  ['حسین احمدی', '', '989124445555', 'user', 'inactive', '', 'telegram'],
  ['نگار قاسمی', 'negar@example.com', '989125556666', 'user', 'active', 'vip,lead', 'landing:welcome'],
];
const insUser = db.prepare('INSERT INTO users (name, email, phone, role, status, tags, source) VALUES (?, ?, ?, ?, ?, ?, ?)');
for (const u of users) insUser.run(...u);

const channels = [
  ['@demo_news', 'کانال اخبار دمو', 'demo_news', 'channel', 'کانال نمونه برای تست پست‌ها', 2450],
  ['@demo_support', 'گروه پشتیبانی دمو', 'demo_support', 'group', 'گروه پشتیبانی نمونه', 380],
];
const insCh = db.prepare('INSERT INTO channels (chat_id, title, username, type, description, members_count) VALUES (?, ?, ?, ?, ?, ?)');
for (const c of channels) insCh.run(...c);

const posts = [
  [1, '🚀 نسخه جدید سرویس رونمایی شد! جزئیات بیشتر در سایت.', 'published'],
  [1, '📢 اطلاعیه: ساعات پشتیبانی در تعطیلات تغییر می‌کند.', 'published'],
  [1, '🎁 تخفیف ویژه پایان هفته — فقط تا جمعه!', 'scheduled'],
  [2, '👋 به گروه پشتیبانی خوش آمدید. سوالات خود را بپرسید.', 'draft'],
];
const insPost = db.prepare("INSERT INTO posts (channel_id, content, status, published_at, scheduled_at) VALUES (?, ?, ?, CASE WHEN ? = 'published' THEN datetime('now','-1 day') ELSE NULL END, CASE WHEN ? = 'scheduled' THEN datetime('now','+2 day') ELSE NULL END)");
for (const p of posts) insPost.run(p[0], p[1], p[2], p[2], p[2]);

const rules = [
  ['قیمت', 'contains', '💰 لیست قیمت‌ها: پایه ۹۹ هزار تومان، حرفه‌ای ۱۹۹ هزار تومان.'],
  ['سلام', 'starts', '👋 سلام! چطور می‌تونم کمکتون کنم؟'],
  ['پشتیبانی', 'contains', '🎧 تیم پشتیبانی هر روز ۹ تا ۱۸ پاسخگوست.'],
];
const insRule = db.prepare('INSERT INTO auto_replies (trigger_text, match_type, reply_text) VALUES (?, ?, ?)');
for (const r of rules) insRule.run(...r);

const campaigns = [
  ['معرفی سرویس جدید', 'telegram', 'all', 'سلام {{name}} عزیز! 🎉 سرویس جدید ما رونمایی شد. برای اطلاعات بیشتر پاسخ دهید.', 'sent', 6, 5, 1],
  ['کمپین واتساپ', 'whatsapp', 'with_phone', 'سلام {{name}}، تخفیف ویژه این هفته فعال شد!', 'draft', 0, 0, 0],
];
const insCamp = db.prepare("INSERT INTO campaigns (name, channel, audience, message, status, total, sent, failed, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'sent' THEN datetime('now','-2 day') ELSE NULL END)");
for (const c of campaigns) insCamp.run(...c, c[4]);

const pageBlocks = JSON.stringify([
  { type: 'hero', title: 'ثبت‌نام دوره رایگان آموزش تلگرام', subtitle: 'یاد بگیرید چگونه کانال و ربات تلگرامی خود را حرفه‌ای مدیریت کنید — کاملاً رایگان', cta: 'همین حالا ثبت‌نام کن', cta_link: '#lead-form', image: '' },
  { type: 'features', title: 'چه چیزهایی یاد می‌گیرید؟', items: 'ساخت و مدیریت کانال|مدیریت پست‌ها و زمان‌بندی انتشار\nربات تلگرام و پاسخ خودکار|اتصال ربات به کانال و پاسخ‌دهی هوشمند\nاتصال واتساپ|ارسال پیام و کمپین به کاربران\nصفحه فرود و جذب لید|ساخت لندینگ و دریافت ثبت‌نام' },
  { type: 'cta', title: 'ظرفیت محدود است!', subtitle: 'همین امروز جای خود را رزرو کنید', button: 'عضویت در کانال تلگرام', telegram: 'demo_news' },
  { type: 'form', title: 'فرم ثبت‌نام دوره', description: 'اطلاعات خود را وارد کنید تا با شما تماس بگیریم', fields: 'name,phone,email,message', button: 'ثبت‌نام رایگان' },
  { type: 'contact', title: 'راه‌های ارتباطی', phone: '021-12345678', email: 'info@example.com', address: 'تهران، خیابان نمونه، پلاک ۱۰' },
]);
const lp = db.prepare('INSERT INTO landing_pages (slug, title, description, blocks, published, visits, submissions) VALUES (?, ?, ?, ?, 1, ?, ?)')
  .run('course', 'دوره رایگان آموزش تلگرام', 'ثبت‌نام دوره رایگان مدیریت کانال و ربات تلگرام', pageBlocks, 42, 2);
const pageId = lp.lastInsertRowid;

const insVisit = db.prepare("INSERT INTO landing_visits (page_id, ip, user_agent, referrer, created_at) VALUES (?, '127.0.0.1', 'demo-seed', 'https://google.com', datetime('now', ?))");
for (let i = 0; i < 30; i++) insVisit.run(pageId, `-${i % 7} day`);
const insSub = db.prepare("INSERT INTO landing_submissions (page_id, name, phone, email, message, created_at) VALUES (?, ?, ?, ?, ?, datetime('now', ?))");
insSub.run(pageId, 'مریم حسینی', '989123334444', 'maryam@example.com', 'سلام، برای دوره ثبت‌نام کردم.', '-1 day');
insSub.run(pageId, 'نگار قاسمی', '989125556666', 'negar@example.com', 'اطلاعات بیشتر می‌خواهم', '-2 day');

set('site_name', 'Teligram Suite');

console.log('✅ Demo data seeded:');
console.log(`   users=${count('users')} channels=${count('channels')} posts=${count('posts')} landing=${count('landing_pages')}`);
process.exit(0);
