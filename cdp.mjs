/**
 * 极简 Chrome DevTools Protocol 驱动（仅用于本项目的真实浏览器验收）。
 * 不依赖 Playwright/Puppeteer；使用 Node 22+ 自带的 WebSocket 与 fetch。
 */

import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function freePort() {
  return await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  return candidates[0];
}

export class CdpSession {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.errors = [];
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString('utf8'));
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (pending) {
          this.pending.delete(message.id);
          if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
          else pending.resolve(message.result);
        }
        return;
      }
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails;
        this.errors.push(details.exception?.description || details.text || 'Runtime exception');
      }
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        this.errors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
      }
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        this.errors.push(`${message.params.entry.text} ${message.params.entry.url || ''}`.trim());
      }
      const handlers = this.listeners.get(message.method) || [];
      for (const handler of [...handlers]) handler(message.params);
    });
  }

  async open() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', () => reject(new Error('无法连接 Chrome 调试端口')), { once: true });
    });
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(handler);
    return () => {
      const list = this.listeners.get(method) || [];
      const index = list.indexOf(handler);
      if (index >= 0) list.splice(index, 1);
    };
  }

  async send(method, params = {}) {
    await this.open();
    const id = this.nextId;
    this.nextId += 1;
    return await new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(`页面脚本执行失败：${result.exceptionDetails.exception?.description || result.exceptionDetails.text}`);
    }
    return result.result?.value;
  }

  async waitFor(predicate, { timeout = 8000, interval = 80, label = '条件' } = {}) {
    const started = Date.now();
    let lastError = null;
    while (Date.now() - started < timeout) {
      try {
        const value = await predicate();
        if (value) return value;
      } catch (error) {
        lastError = error;
      }
      await sleep(interval);
    }
    throw new Error(`等待${label}超时（${timeout}ms）${lastError ? `：${lastError.message}` : ''}`);
  }

  async waitForSelector(selector, options = {}) {
    return await this.waitFor(
      async () => await this.evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`),
      { label: `元素 ${selector}`, ...options },
    );
  }

  async waitForText(text, options = {}) {
    return await this.waitFor(
      async () => await this.evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`),
      { label: `文本「${text}」`, ...options },
    );
  }

  async click(selector) {
    const clicked = await this.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; if (el.disabled) return 'disabled'; el.click(); return true; })()`);
    if (clicked === 'disabled') throw new Error(`按钮处于禁用状态：${selector}`);
    if (!clicked) throw new Error(`找不到可点击元素：${selector}`);
  }

  async fill(selector, value) {
    const filled = await this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    if (!filled) throw new Error(`找不到输入框：${selector}`);
  }

  async screenshot(filePath) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, Buffer.from(data, 'base64'));
  }

  async close() {
    try {
      await this.send('Browser.close');
    } catch {
      // 连接可能随浏览器一起关闭。
    }
    try {
      this.ws.close();
    } catch {
      // 忽略已关闭的连接。
    }
  }
}

export async function launchBrowser({ width = 390, height = 844, mobile = true, reducedMotion = true, extraArgs = [] } = {}) {
  const chrome = findChrome();
  const port = await freePort();
  const profileDir = path.join(os.tmpdir(), `shizhou-cdp-${process.pid}-${Date.now()}-${Math.floor(Math.random() * 10000)}`);
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--mute-audio',
    '--hide-scrollbars',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    `--window-size=${width},${height}`,
    ...extraArgs,
    'about:blank',
  ];
  const child = spawn(chrome, args, { stdio: 'ignore', windowsHide: true });
  let target = null;
  try {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
        if (response.ok) {
          target = await response.json();
          break;
        }
      } catch {
        // Chrome 尚在启动。
      }
      await sleep(100);
    }
    if (!target) throw new Error('无头 Chrome 启动超时');
    const session = new CdpSession(target.webSocketDebuggerUrl);
    await session.open();
    await session.send('Page.enable');
    await session.send('Runtime.enable');
    await session.send('Log.enable');
    await session.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    if (reducedMotion) {
      await session.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    }
    page = session;
    current = { child, session, port, profileDir, target };
    return current;
  } catch (error) {
    try {
      child.kill();
    } catch {
      // 忽略退出清理失败。
    }
    throw error;
  }
}

let current = null;
let page = null;

export async function openPage(url) {
  if (!current) throw new Error('请先调用 launchBrowser');
  await page.send('Page.navigate', { url });
  await page.waitFor(async () => (await page.evaluate('document.readyState')) === 'complete', { label: '页面加载' });
  await page.waitForSelector('#screen .view', { label: '应用首屏' });
  return page;
}

export function getPage() {
  if (!page) throw new Error('浏览器尚未创建页面');
  return page;
}

export async function closeBrowser() {
  if (!current) return;
  await current.session.close();
  await sleep(350);
  try {
    current.child.kill();
  } catch {
    // 忽略退出清理失败。
  }
  const dir = current.profileDir;
  current = null;
  page = null;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      await fs.rm(dir, { recursive: true, force: true });
      break;
    } catch {
      await sleep(160);
    }
  }
}

export { sleep };
