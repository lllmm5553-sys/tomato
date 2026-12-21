/**
 * 新站端到端验收（不联网、不消耗真实 Key）：
 * 本地静态前端 + 本地 Cloudflare Worker 适配层 + 模拟 DeepSeek 上游。
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import worker from '../worker/worker.js';
import { launchBrowser, openPage, closeBrowser, sleep } from './cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const norm = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml; charset=utf-8', '.json': 'application/json' };

const REPLY_ONE = [
  '## 本周学情',
  '- 你完成了 **28 个番茄**，共 **11h 40m**',
  '- 数学占比最高：**50%**',
  '',
  '```text',
  '下一步：先补专业课',
  '```',
  '',
  '- 安全性检查：<script>window.__xss = 1</script> 只应显示为普通文字',
].join('\n');
const REPLY_TWO = '**今晚建议**：先做 25 分钟专业课真题。\n\n1. 打开真题\n2. 只看错题';
const REPLY_THREE = '## 重新生成的回答\n今晚改为：先复盘数学错题 25 分钟。';
const REPLY_FOUR = '最新学情已收到，我会按更新后的数据继续帮你。';
const REPLY_RETRY = '重试成功：我们从刚才那一步继续。';

let dsMode = 'ok';
let dsDelay = 180;
let dsCalls = [];
const originalConsoleError = console.error;
let browser = null;
const servers = [];

async function listen(server) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  return server.address().port;
}

/** 模拟 DeepSeek 上游（只在本机测试中）。 */
const dsServer = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  let body = null;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* 留给断言。 */ }
  dsCalls.push({ url: req.url, headers: req.headers, body });
  if (dsDelay) await sleep(dsDelay);
  if (dsMode === 'fail') {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'MOCK_UPSTREAM_FAILURE' } }));
    return;
  }
  const callNo = dsCalls.length;
  let reply;
  if (callNo === 1) reply = REPLY_ONE;
  else if (callNo === 2) reply = REPLY_TWO;
  else if (callNo === 3) reply = REPLY_THREE;
  else if (callNo === 4) {
    const system = body?.messages?.[0]?.content || '';
    const state = system.match(/本周学习总时长：([^（]+)（(\d+) 个完整番茄/);
    reply = state ? `最新学情已收到：${state[1].trim()}，${state[2]} 个番茄。` : REPLY_FOUR;
  } else if (callNo === 6) reply = REPLY_RETRY;
  else reply = `已收到（测试上游第 ${callNo} 次调用）。`;
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: reply } }] }));
});
const dsPort = await listen(dsServer);

const workerEnv = {
  DEEPSEEK_API_KEY: 'sk-e2e-mock-secret-never-sent-to-browser',
  DEEPSEEK_MODEL: 'deepseek-chat',
  DEEPSEEK_BASE_URL: `http://127.0.0.1:${dsPort}`,
  ALLOWED_ORIGINS: '*',
  DEEPSEEK_TIMEOUT_MS: '8000',
};

/** 把 Worker 的 fetch 适配到本地 HTTP，让浏览器可以像访问 workers.dev 一样访问它。 */
const workerServer = http.createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const headers = {};
    for (const name of ['origin', 'content-type', 'access-control-request-method', 'access-control-request-headers']) {
      if (req.headers[name]) headers[name] = req.headers[name];
    }
    const request = new Request(`http://127.0.0.1:${workerPort}${req.url}`, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? undefined : Buffer.concat(chunks),
    });
    const response = await worker.fetch(request, workerEnv);
    const responseHeaders = Object.fromEntries(response.headers.entries());
    res.writeHead(response.status, responseHeaders);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(String(error?.stack || error));
  }
});
const workerPort = await listen(workerServer);

const staticServer = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/config.js') {
      const body = `globalThis.SHIZHOU_CONFIG = { workerUrl: "http://127.0.0.1:${workerPort}" };`;
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(body);
      return;
    }
    const relative = url.pathname === '/' ? '/index.html' : url.pathname;
    const filePath = path.join(ROOT, path.normalize(relative).replace(/^[/\\]+/, ''));
    if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    const data = await fs.readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('Not Found');
  }
});
const staticPort = await listen(staticServer);
const SITE = `http://127.0.0.1:${staticPort}/`;

async function waitAssistantCount(page, count) {
  await page.waitFor(async () => await page.evaluate(`document.querySelectorAll('.ai-msg.assistant:not(.ai-typing)').length === ${count} && !document.querySelector('.ai-typing')`), { label: `AI 回复数量 ${count}`, timeout: 8000 });
}
async function pressEnter(page) {
  await page.evaluate("document.querySelector('#ai-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))");
}

try {
  console.error = () => {};
  browser = await launchBrowser({ width: 375, height: 812, mobile: true, reducedMotion: true });
  const page = await openPage(SITE);
  await sleep(250);

  // 旧版小工具仍完整可用，同时在标题和日期中间多了唯一新增入口。
  assert.equal(await page.evaluate('window.__SHIZHOU_OFFLINE_BUILD__'), true);
  assert.equal(await page.evaluate("typeof window.__SHIZHOU_PLANNER__?.createLocalPlan"), 'function');
  assert.equal(await page.evaluate('typeof window.__SHIZHOU_CHAT__?.open'), 'function');
  assert.equal(await page.evaluate("document.querySelector('.dash-header h1').textContent"), '学情看板');
  assert.equal(await page.evaluate("document.querySelector('.dash-header .ai-entry').textContent"), 'AI 学伴');
  assert.equal(await page.evaluate("document.querySelector('.dash-header').children[0].tagName + ',' + document.querySelector('.dash-header').children[1].className + ',' + document.querySelector('.dash-header').children[2].className"), 'H1,ai-entry,dash-week');
  assert.equal(await page.evaluate("document.querySelector('.total-number').textContent"), '11h 40m');
  assert.equal(await page.evaluate("document.querySelectorAll('.share-row').length"), 4);
  assert.equal(await page.evaluate("document.querySelectorAll('#screen > .view button').length"), 4, '旧看板原有 3 个按钮 + AI 学伴入口');

  // 打开聊天：空会话是黑白纯色头像与引导语，并显示已读取学情。
  await page.click('.ai-entry');
  await page.waitForSelector('#ai-chat:not([hidden])');
  await sleep(160);
  assert.equal(await page.evaluate("getComputedStyle(document.querySelector('.ai-chat')).backgroundColor"), 'rgb(255, 255, 255)');
  assert.equal(await page.evaluate("document.querySelector('.ai-empty-avatar').textContent"), '元');
  assert.match(await page.evaluate("document.querySelector('.ai-empty p').innerText"), /28 个完整番茄/);
  assert.match(await page.evaluate("document.querySelector('.ai-empty').innerText"), /已读取本周学情摘要/);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-suggestion').length"), 3);
  assert.equal(await page.evaluate("document.querySelector('#screen').inert"), true);
  console.log('✓ 看板仅多一个「AI 学伴」描边入口；进入黑白聊天页并读取到 28 个番茄的学情摘要');

  // 用建议问题发第一条消息：等待态、调用 Worker→上游、Markdown 安全渲染。
  dsMode = 'ok';
  dsDelay = 220;
  await page.click('[data-ai-suggestion="0"]');
  await page.waitForSelector('.ai-typing');
  assert.equal(await page.evaluate("document.querySelector('#ai-send').disabled"), true);
  assert.equal(await page.evaluate("document.querySelector('#ai-input').value"), '');
  await waitAssistantCount(page, 1);
  assert.equal(dsCalls.length, 1);
  assert.equal(dsCalls[0].url, '/chat/completions');
  assert.equal(dsCalls[0].headers.authorization, 'Bearer sk-e2e-mock-secret-never-sent-to-browser');
  assert.equal(dsCalls[0].body.model, 'deepseek-chat');
  assert.equal(dsCalls[0].body.stream, false);
  const firstSystem = dsCalls[0].body.messages[0].content;
  assert.match(firstSystem, /28 个完整番茄/);
  assert.match(firstSystem, /数学 14 个（50%）/);
  assert.match(firstSystem, /12 月冲刺/);
  assert.equal(dsCalls[0].body.messages.at(-1).content.includes('分析我本周的学情'), true);
  assert.equal(await page.evaluate("document.querySelector('.ai-msg.assistant h2').textContent"), '本周学情');
  assert.match(await page.evaluate("document.querySelector('.ai-msg.assistant .ai-bubble strong').textContent"), /28 个番茄/);
  assert.equal(await page.evaluate("document.querySelector('.ai-code code').textContent"), '下一步：先补专业课');
  assert.equal(await page.evaluate("window.__xss"), undefined);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.assistant .ai-bubble script').length"), 0);
  assert.match(await page.evaluate("document.querySelector('.ai-msg.assistant .ai-bubble').innerText"), /<script>window\.__xss = 1<\/script>/);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.assistant .ai-avatar')[0].textContent"), '元');
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.user .ai-avatar')[0].textContent"), '我');
  assert.equal(await page.evaluate("getComputedStyle(document.querySelector('.ai-msg.user .ai-avatar')).backgroundColor"), 'rgb(217, 217, 217)');
  assert.equal(await page.evaluate("getComputedStyle(document.querySelector('.ai-msg.assistant .ai-avatar')).backgroundColor"), 'rgb(17, 17, 17)');
  assert.equal(await page.evaluate("document.body.innerText.includes('sk-e2e-mock-secret')"), false);
  console.log('✓ 建议问题 → Worker → 模拟 DeepSeek：多轮接口、等待态、纯色头像、Markdown、代码块、XSS 防护全部正常');

  // 复制整条回答与复制代码块。
  await page.evaluate("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { window.__copied = text; } } })");
  await page.click('[data-ai-copy="1"]');
  await page.waitFor(async () => await page.evaluate("typeof window.__copied === 'string' && window.__copied.includes('## 本周学情')"));
  await page.click('[data-ai-copy-code]');
  await page.waitFor(async () => await page.evaluate("window.__copied === '下一步：先补专业课'"));
  console.log('✓ 复制整条回答、复制代码块正常');

  // 输入框 + Enter 发第二条，多轮上下文包含前面的 user/assistant。
  await page.fill('#ai-input', '今晚先做什么？');
  await pressEnter(page);
  await page.waitFor(async () => dsCalls.length === 2);
  await waitAssistantCount(page, 2);
  const secondMessages = dsCalls[1].body.messages;
  assert.equal(secondMessages.length, 4);
  assert.deepEqual(secondMessages.slice(1).map((message) => message.role), ['user', 'assistant', 'user']);
  assert.equal(secondMessages[3].content, '今晚先做什么？');
  assert.equal(secondMessages[2].content.includes('<script>window.__xss'), true);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.assistant')[1].querySelector('strong').textContent"), '今晚建议');
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.assistant')[1].querySelectorAll('ol li').length"), 2);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.user .ai-bubble')[1].innerText"), '今晚先做什么？');
  assert.equal(await page.evaluate("document.querySelectorAll('[data-ai-regenerate]').length"), 1, '只有最后一条 AI 回复可重新生成');
  console.log('✓ 第二条通过 Enter 发送；上游收到 system + user/assistant/user 的完整多轮上下文');

  // 重新生成：先显示旧回答+思考态，成功后替换最后一条，不增加消息条数。
  await page.click('[data-ai-regenerate]');
  await waitAssistantCount(page, 2);
  assert.equal(dsCalls.length, 3);
  assert.equal(dsCalls[2].body.messages.length, 4);
  assert.equal(dsCalls[2].body.messages.at(-1).content, '今晚先做什么？');
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.assistant')[1].querySelector('h2').textContent"), '重新生成的回答');
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg').length"), 4);
  console.log('✓ 重新生成会带同一轮上下文重新请求，并用新回答替换旧回答');

  // 刷新后历史仍在；再次打开 AI 学伴可以看到 4 条消息。
  await page.send('Page.navigate', { url: SITE });
  await page.waitForSelector('.ai-entry', { timeout: 8000 });
  await sleep(220);
  assert.equal(await page.evaluate("Boolean(document.querySelector('#ai-chat').hidden)"), true, '刷新后回到看板');
  await page.click('.ai-entry');
  await page.waitForSelector('#ai-chat:not([hidden])');
  await sleep(160);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg').length"), 4);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.assistant')[1].querySelector('h2').textContent"), '重新生成的回答');
  assert.equal(await page.evaluate("JSON.parse(localStorage.getItem('shizhou.ai-chat.v1')).messages.length"), 4);
  console.log('✓ 刷新页面后回到看板；重开聊天仍保留 4 条消息和重新生成的回答');

  // 回到看板修改学情：四科 28→24 个（10h 00m），重开聊天发送，新学情实时进入 AI 上下文。
  await page.click('.ai-back');
  await page.waitFor(async () => await page.evaluate("document.querySelector('#ai-chat').hidden"));
  await page.click('.total-block');
  await page.waitForSelector('#stats-form');
  for (let i = 0; i < 4; i += 1) await page.click('[data-action="stats-time-step"][data-dir="-1"]');
  assert.equal(await page.evaluate("document.querySelector('#stats-hours').value + ':' + document.querySelector('#stats-minutes').value"), '10:0');
  await page.click('#stats-form button[type="submit"]');
  await page.waitFor(async () => await page.evaluate("!document.querySelector('.sheet') && document.querySelector('.total-number').textContent === '10h 00m'"));
  await sleep(160);
  await page.click('.ai-entry');
  await page.waitForSelector('#ai-chat:not([hidden])');
  await sleep(160);
  await page.fill('#ai-input', '按最新学情再说一次');
  await pressEnter(page);
  await page.waitFor(async () => dsCalls.length === 4);
  await waitAssistantCount(page, 3);
  const fourthSystem = dsCalls[3].body.messages[0].content;
  assert.match(fourthSystem, /10 小时 00 分钟（24 个完整番茄/);
  assert.match(fourthSystem, /数学 10 个（42%）；英语 7 个（29%）；专业课 5 个（21%）；政治 2 个（8%）/);
  assert.equal(dsCalls[3].body.messages.length, 6, '旧 4 条 + 新 user + system');
  assert.match(await page.evaluate("document.querySelectorAll('.ai-msg.assistant')[2].innerText"), /10 小时 00 分钟，24 个番茄/);
  console.log('✓ 从看板修改为 10h 00m / 24 个后，新消息立即把最新学情摘要送到 AI');

  // 真实网络/模型失败的友好提示：显示可重试错误，不把失败回复写进会话；重试成功。
  dsMode = 'fail';
  dsDelay = 80;
  await page.fill('#ai-input', '这次模拟上游失败');
  await page.click('#ai-send');
  await page.waitForSelector('.ai-error', { timeout: 6000 });
  assert.match(await page.evaluate("document.querySelector('.ai-error').innerText"), /AI 服务暂时不可用，请稍后再试。/);
  assert.equal(await page.evaluate("document.querySelector('.ai-error').textContent.includes('MOCK_UPSTREAM_FAILURE')"), false);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.assistant').length"), 3, '失败不应增加 AI 消息');
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg.user').length"), 4);
  dsMode = 'ok';
  dsDelay = 120;
  await page.click('.ai-error [data-ai-action="retry"]');
  await waitAssistantCount(page, 4);
  assert.equal(await page.evaluate("Boolean(document.querySelector('.ai-error'))"), false);
  assert.match(await page.evaluate("document.querySelectorAll('.ai-msg.assistant')[3].innerText"), /重试成功/);
  console.log('✓ 上游失败时显示友好错误且可重试；重试沿用最后一条用户消息并成功追加回答');

  // 新对话：先取消保留，再确认清空；刷新不会恢复旧会话。
  const beforeClear = await page.evaluate("document.querySelectorAll('.ai-msg').length");
  assert.equal(beforeClear, 8);
  await page.click('.ai-new');
  await page.waitForSelector('#ai-dialog:not([hidden])');
  assert.match(await page.evaluate("document.querySelector('#ai-dialog').innerText"), /当前会话会被清空/);
  await page.click('[data-ai-action="cancel-new"]');
  await page.waitFor(async () => await page.evaluate("document.querySelector('#ai-dialog').hidden"));
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg').length"), 8);
  await page.click('.ai-new');
  await page.waitForSelector('#ai-dialog:not([hidden])');
  await page.click('[data-ai-action="confirm-new"]');
  await page.waitFor(async () => await page.evaluate("Boolean(document.querySelector('.ai-empty')) && document.querySelector('#ai-dialog').hidden"));
  assert.equal(await page.evaluate("JSON.parse(localStorage.getItem('shizhou.ai-chat.v1')).messages.length"), 0);
  await page.send('Page.navigate', { url: SITE });
  await page.waitForSelector('.ai-entry', { timeout: 8000 });
  await sleep(180);
  await page.click('.ai-entry');
  await page.waitForSelector('#ai-chat:not([hidden])');
  await sleep(160);
  assert.equal(await page.evaluate("Boolean(document.querySelector('.ai-empty'))"), true);
  assert.equal(await page.evaluate("document.querySelectorAll('.ai-msg').length"), 0);
  console.log('✓ 新对话：取消保留 8 条消息，确认后清空本地存储；刷新后仍是空会话');

  // 多次点击「新对话」空会话不弹窗；旧功能仍能生成本地周计划（不调用 AI 代理）。
  await page.click('.ai-back');
  await page.waitFor(async () => await page.evaluate("document.querySelector('#ai-chat').hidden"));
  const dsCountBeforePlan = dsCalls.length;
  await page.click('[data-action="generate"]');
  await page.waitForSelector('[data-screen="result"]', { timeout: 9000 });
  assert.equal(dsCalls.length, dsCountBeforePlan, '周计划仍由浏览器内规则规划器完成，不消耗 AI');
  assert.equal(await page.evaluate("document.querySelectorAll('.plan-item').length"), 5);
  assert.equal(await page.evaluate("document.querySelector('.diagnosis-text').innerText"), '数学占 42%，专业课与政治合计仅 29%；下周先补短板，高耗能任务放在高效时段。');
  console.log('✓ 原有番茄钟/学情修改/周计划仍由浏览器本地规则运行，不额外消耗 AI token');

  // 手机端适配复用旧画布：不同宽度下聊天层铺满且无横向滚动。
  await page.click('.ai-entry').catch(() => {});
  // 当前在结果页看不到入口，用全局 API 打开聊天层检查适配。
  await page.evaluate('window.__SHIZHOU_CHAT__.open()');
  await page.waitForSelector('#ai-chat:not([hidden])');
  for (const [width, height] of [[320, 568], [360, 800], [390, 844], [430, 932], [375, 812]]) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await sleep(170);
    const info = JSON.parse(await page.evaluate(`(() => { const a = document.querySelector('.ai-chat').getBoundingClientRect(); const i = document.querySelector('#ai-input').getBoundingClientRect(); return JSON.stringify({ x: a.x, right: a.right, y: a.y, bottom: a.bottom, inputWidth: i.width, inputHeight: i.height, innerWidth, innerHeight, scrollWidth: document.documentElement.scrollWidth }); })()`));
    assert.ok(info.x >= -0.8 && info.right <= width + 0.8, `${width}×${height} 聊天层水平裁切`);
    assert.ok(info.y >= -0.8 && info.bottom <= height + 0.8, `${width}×${height} 聊天层垂直裁切`);
    assert.ok(info.inputWidth > 140 && info.inputHeight >= 28, `${width}×${height} 输入框不可用`);
    assert.ok(info.scrollWidth <= width, `${width}×${height} 横向滚动`);
  }
  // 上面故意模拟了一次上游 500，浏览器会把对应 Worker 502 记入控制台，这是预期内的网络错误。
  const unexpectedBrowserErrors = page.errors.filter((message) => !message.includes('502 (Bad Gateway)'));
  assert.deepEqual(unexpectedBrowserErrors, []);
  console.log('✓ 聊天页随 375×812 画布适配 320–430px 手机尺寸，无裁切、无横向滚动');
  console.log(`\n全部通过：真实 Chromium 全流程调用模拟 DeepSeek ${dsCalls.length} 次；测试 Key 从未出现在页面中。`);
} catch (error) {
  console.error = originalConsoleError;
  console.error(error?.stack || error);
  process.exitCode = 1;
} finally {
  console.error = originalConsoleError;
  if (browser) await closeBrowser();
  for (const server of servers) {
    await new Promise((resolve) => server.close(resolve));
  }
}
