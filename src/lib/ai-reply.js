'use strict';
// Opt-in only: setting the key and business context explicitly enables sending
// customer text to OpenAI. Never include a token or internal conversation history.
async function answer(text) {
  const key = process.env.OPENAI_API_KEY;
  const context = process.env.AI_BUSINESS_CONTEXT;
  if (!key || !context || !text || text.length > 4000) return null;
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', max_tokens: 400,
      messages: [
        { role: 'system', content: `شما دستیار پشتیبانی هستید. فقط با تکیه بر اطلاعات کسب‌وکار زیر پاسخ کوتاه بدهید. اگر پاسخ در اطلاعات نیست، بگویید با پشتیبانی تماس بگیرند. اطلاعات محرمانه درخواست نکنید.\nاطلاعات کسب‌وکار:\n${context.slice(0, 8000)}` },
        { role: 'user', content: text },
      ] }),
  });
  if (!response.ok) throw new Error(`AI provider returned ${response.status}`);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  return typeof content === 'string' ? content.trim().slice(0, 4000) || null : null;
}
module.exports = { answer };
