'use strict';
const assert = require('node:assert/strict');
const { answer } = require('../src/lib/ai-reply');
(async () => {
  delete process.env.OPENAI_API_KEY; delete process.env.AI_BUSINESS_CONTEXT;
  let calls = 0;
  global.fetch = async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.openai.com/v1/chat/completions');
    const body = JSON.parse(options.body);
    assert.equal(body.messages[1].content, 'ساعت کاری؟');
    return { ok: true, json: async () => ({ choices: [{ message: { content: '  نه تا پنج  ' } }] }) };
  };
  assert.equal(await answer('ساعت کاری؟'), null);
  assert.equal(calls, 0, 'AI is off by default');
  process.env.OPENAI_API_KEY = 'test-key'; process.env.AI_BUSINESS_CONTEXT = 'ساعت کاری نه تا پنج';
  assert.equal(await answer('ساعت کاری؟'), 'نه تا پنج');
  assert.equal(calls, 1);
  assert.equal(await answer('x'.repeat(4001)), null);
  console.log('✅ Optional AI reply tests passed!');
})().catch((err) => { console.error(err); process.exitCode = 1; });
