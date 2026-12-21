import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/worker.js';

const ORIGIN = 'https://student.github.io';
const BASE_ENV = {
  DEEPSEEK_API_KEY: 'sk-test-only-not-a-real-key',
  DEEPSEEK_MODEL: 'deepseek-chat',
  DEEPSEEK_BASE_URL: 'https://mock.deepseek.local',
  ALLOWED_ORIGINS: ORIGIN,
};
const originalFetch = globalThis.fetch;
const originalConsoleError = console.error;

function installFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init, body: JSON.parse(init.body || '{}') });
    return await handler(url, init);
  };
  return calls;
}

function restoreFetch() {
  globalThis.fetch = originalFetch;
}

function mockReply(content) {
  return new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content } }], usage: { total_tokens: 88 } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function chatRequest(body, origin = ORIGIN) {
  const headers = { 'Content-Type': 'application/json' };
  if (origin !== null) headers.Origin = origin;
  return new Request('https://api.example.workers.dev/api/chat', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const sampleContext = {
  goal: { title: '12 月冲刺', target: '目标分 380+' },
  totalPomodoros: 28,
  totalMinutes: 700,
  duration: '11h 40m',
  streakDays: 5,
  subjects: [
    { subject: '数学', count: 14, percent: 50 },
    { subject: '英语', count: 7, percent: 25 },
    { subject: '专业课', count: 5, percent: 18 },
    { subject: '政治', count: 2, percent: 7 },
  ],
  plan: {
    status: 'accepted',
    totalPomodoros: 32,
    limit: 34,
    diagnosis: '数学投入稳定，但专业课与政治占比偏低；下周先补短板，高耗能任务放在高效时段。',
    items: [
      { subject: '数学', task: '真题错题复盘', pomodoros: 9, weekdays: [1, 3, 5] },
      { subject: '专业课', task: '框架默写 + 真题', pomodoros: 10, weekdays: [2, 4, 6, 7] },
    ],
  },
};

test('健康检查与 CORS：只允许配置的 GitHub Pages 来源', async () => {
  const allowed = await worker.fetch(new Request('https://api.example.workers.dev/api/health', { headers: { Origin: ORIGIN } }), BASE_ENV);
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.deepEqual(await allowed.json(), { ok: true, service: 'shizhou-ai-study-api', aiConfigured: true, model: 'deepseek-chat' });

  const preflight = await worker.fetch(new Request('https://api.example.workers.dev/api/chat', { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } }), BASE_ENV);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'POST, GET, OPTIONS');
  assert.equal(preflight.headers.get('Access-Control-Allow-Headers'), 'Content-Type');

  const blocked = await worker.fetch(chatRequest({ messages: [{ role: 'user', content: '你好' }] }, 'https://evil.example'), BASE_ENV);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal((await blocked.json()).error, 'ORIGIN_NOT_ALLOWED');
});

test('未配置密钥：返回明确错误，不调用任何上游', async () => {
  const calls = installFetch(async () => mockReply('不应调用'));
  try {
    const response = await worker.fetch(chatRequest({ messages: [{ role: 'user', content: '你好' }] }), { ...BASE_ENV, DEEPSEEK_API_KEY: '' });
    assert.equal(response.status, 500);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    const data = await response.json();
    assert.equal(data.error, 'AI_NOT_CONFIGURED');
    assert.match(data.message, /尚未配置密钥/);
    assert.equal(calls.length, 0);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  } finally { restoreFetch(); }
});

test('输入校验：坏 JSON、空消息、错误角色、过长内容、最后一条不是用户', async () => {
  const calls = installFetch(async () => mockReply('不应调用'));
  try {
    const cases = [
      ['{broken', 'INVALID_JSON'],
      [{ messages: [] }, 'INVALID_MESSAGES'],
      [{ messages: [{ role: 'system', content: '越权' }] }, 'INVALID_MESSAGES'],
      [{ messages: [{ role: 'user', content: 'x'.repeat(4001) }] }, 'INVALID_MESSAGES'],
      [{ messages: [{ role: 'user', content: '问' }, { role: 'assistant', content: '答' }] }, 'INVALID_MESSAGES'],
    ];
    for (const [body, code] of cases) {
      const response = await worker.fetch(chatRequest(body), BASE_ENV);
      assert.equal(response.status, 400, JSON.stringify(body).slice(0, 80));
      assert.equal((await response.json()).error, code);
    }
    assert.equal(calls.length, 0);
  } finally { restoreFetch(); }
});

test('真实上游调用结构：系统提示含准确学情、Key 只在 Authorization、返回 AI 文本', async () => {
  const calls = installFetch(async () => mockReply('## 本周学情\n- 完成 **28 个番茄**\n- 专业课优先'));
  try {
    const response = await worker.fetch(chatRequest({ messages: [{ role: 'user', content: '帮我分析本周学情' }], studyContext: sampleContext }), BASE_ENV);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.equal(response.headers.get('Content-Type'), 'application/json; charset=utf-8');
    const data = await response.json();
    assert.deepEqual(data, { ok: true, reply: '## 本周学情\n- 完成 **28 个番茄**\n- 专业课优先', model: 'deepseek-chat' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://mock.deepseek.local/chat/completions');
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.headers.Authorization, 'Bearer sk-test-only-not-a-real-key');
    assert.equal(calls[0].body.model, 'deepseek-chat');
    assert.equal(calls[0].body.stream, false);
    assert.equal(calls[0].body.max_tokens, 900);
    assert.equal(calls[0].body.messages[0].role, 'system');
    assert.equal(calls[0].body.messages[1].role, 'user');
    const system = calls[0].body.messages[0].content;
    assert.match(system, /你是「拾周 · AI 学伴」/);
    assert.match(system, /28 个完整番茄/);
    assert.match(system, /11 小时 40 分钟/);
    assert.match(system, /数学 14 个（50%）/);
    assert.match(system, /已采纳/);
    assert.match(system, /共 32 个番茄，上限 34 个/);
    assert.match(system, /专业课\/框架默写 \+ 真题 10 个/);
    assert.ok(!JSON.stringify(data).includes(BASE_ENV.DEEPSEEK_API_KEY), '响应不应回显 API Key');
  } finally { restoreFetch(); }
});

test('多轮上下文最多发送最近 16 条，清洗无关键并保留用户最新消息', async () => {
  const calls = installFetch(async () => mockReply('收到'));
  try {
    const longHistory = [];
    for (let i = 0; i < 12; i += 1) {
      longHistory.push({ role: 'user', content: `问题${i} ${'甲'.repeat(1800)}` });
      longHistory.push({ role: 'assistant', content: `回答${i} ${'乙'.repeat(1800)}` });
    }
    longHistory.push({ role: 'user', content: '最新问题：今晚怎么复习？' });
    const response = await worker.fetch(chatRequest({ messages: longHistory, studyContext: { ...sampleContext, hacker: 'ignore' } }), BASE_ENV);
    assert.equal(response.status, 200);
    assert.equal(calls.length, 1);
    const sent = calls[0].body.messages;
    assert.ok(sent.length <= 17 && sent.length >= 3, `应保留最近多轮且不超过 system + 16 条，实际 ${sent.length}`);
    assert.equal(sent[0].role, 'system');
    assert.equal(sent[1].role, 'user');
    assert.equal(sent[sent.length - 1].content, '最新问题：今晚怎么复习？');
    const totalChars = sent.slice(1).reduce((sum, message) => sum + message.content.length, 0);
    assert.ok(totalChars <= 20000, `上下文过长：${totalChars}`);
    assert.ok(!JSON.stringify(sent).includes('"hacker"'));
  } finally { restoreFetch(); }
});

test('上游失败/空回复/超时均返回统一错误，不泄露上游内容或密钥', async () => {
  const oldConsoleError = console.error;
  console.error = () => {};
  try {
    installFetch(async () => new Response('internal secret-like details sk-upstream', { status: 500 }));
    let response = await worker.fetch(chatRequest({ messages: [{ role: 'user', content: '你好' }], studyContext: sampleContext }), BASE_ENV);
    assert.equal(response.status, 502);
    let data = await response.json();
    assert.equal(data.ok, false);
    assert.equal(data.error, 'AI_UPSTREAM_ERROR');
    assert.match(data.message, /暂时不可用/);
    assert.ok(!JSON.stringify(data).includes('secret-like'));
    assert.ok(!JSON.stringify(data).includes(BASE_ENV.DEEPSEEK_API_KEY));

    installFetch(async () => mockReply('   '));
    response = await worker.fetch(chatRequest({ messages: [{ role: 'user', content: '你好' }] }), BASE_ENV);
    assert.equal(response.status, 502);
    data = await response.json();
    assert.equal(data.error, 'AI_EMPTY_REPLY');

    installFetch(async () => { throw Object.assign(new Error('timeout'), { name: 'TimeoutError' }); });
    response = await worker.fetch(chatRequest({ messages: [{ role: 'user', content: '你好' }] }), BASE_ENV);
    assert.equal(response.status, 504);
    data = await response.json();
    assert.equal(data.error, 'AI_TIMEOUT');
    assert.match(data.message, /超时/);
  } finally {
    restoreFetch();
    console.error = oldConsoleError;
  }
});

test('不存在的接口返回 404，不允许的方法返回 405', async () => {
  const notFound = await worker.fetch(new Request('https://api.example.workers.dev/nope', { headers: { Origin: ORIGIN } }), BASE_ENV);
  assert.equal(notFound.status, 404);
  const wrongMethod = await worker.fetch(new Request('https://api.example.workers.dev/api/chat', { headers: { Origin: ORIGIN } }), BASE_ENV);
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('Allow'), 'POST, OPTIONS');
});
