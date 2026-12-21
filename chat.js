/* 拾周 · AI 学伴（新站新增）
 * 纯黑白响应式聊天单页：多轮上下文、基础 Markdown、复制、重新生成、新对话、只保存当前一个会话。
 * 真实 AI 通过 config.js 指向的 Cloudflare Worker 调用；API Key 永远不在这里。
 */

const CHAT_STORAGE_KEY = 'shizhou.ai-chat.v1';
const CHAT_MAX_INPUT = 2000;
const CHAT_MAX_STORED = 80;
const CHAT_TIMEOUT_MS = 50000;
const CHAT_SUGGESTIONS = [
  { label: '分析我本周的学情', prompt: '请分析我本周的学情，指出时间和科目结构里最值得调整的一点，并给我下一步建议。' },
  { label: '帮我安排今晚的复习', prompt: '请结合我本周的学情，帮我安排今晚的复习。给我一个不超过 3 项、可以直接开始的清单。' },
  { label: '我该怎么补薄弱科目？', prompt: '根据我本周各科的投入，我应该优先补哪个科目？请给我一个下周可执行的调整方案。' },
];

const chatLayer = document.getElementById('ai-chat');
const chatMessagesEl = document.getElementById('ai-messages');
const chatForm = document.getElementById('ai-form');
const chatInput = document.getElementById('ai-input');
const chatSendButton = document.getElementById('ai-send');
const chatDialog = document.getElementById('ai-dialog');

const chatState = {
  messages: [],
  busy: false,
  error: null,
  lastFocus: null,
  initialised: false,
};

function chatEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function loadChatMessages() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(CHAT_STORAGE_KEY) || 'null');
    if (!Array.isArray(raw?.messages)) return [];
    return raw.messages
      .filter((message) => message && ['user', 'assistant'].includes(message.role)
        && typeof message.content === 'string' && message.content.trim())
      .slice(-CHAT_MAX_STORED)
      .map((message) => ({ role: message.role, content: message.content.trim().slice(0, 20000), createdAt: Number(message.createdAt) || 0 }));
  } catch {
    return [];
  }
}

function persistChat() {
  try {
    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify({ messages: chatState.messages, updatedAt: Date.now() }));
  } catch {
    // 浏览器禁用本地存储或空间不足时，本次会话仍可在内存中继续使用。
  }
}

function getStudySummarySafe() {
  try {
    return globalThis.__SHIZHOU_APP__?.getStudySummary?.() || null;
  } catch {
    return null;
  }
}

/* ---------- 安全的基础 Markdown 渲染：先转义 HTML，再生成允许的标签 ---------- */

function renderInline(raw) {
  let text = chatEscape(raw);
  const codeTokens = [];
  text = text.replace(/`([^`\n]+)`/g, (_, code) => {
    codeTokens.push(`<code>${code}</code>`);
    return `\u0000${codeTokens.length - 1}\u0000`;
  });
  text = text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return text.replace(/\u0000(\d+)\u0000/g, (_, index) => codeTokens[Number(index)] || '');
}

function renderMarkdown(source) {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  let result = '';
  let paragraph = [];
  let index = 0;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    result += `<p>${paragraph.map(renderInline).join('<br>')}</p>`;
    paragraph = [];
  };

  while (index < lines.length) {
    const line = lines[index];
    const fence = line.match(/^\s*```([\w.+#-]*)\s*$/);
    if (fence) {
      flushParagraph();
      const language = fence[1] || 'code';
      const codeLines = [];
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      result += `<div class="ai-code"><div class="ai-code-head"><span>${chatEscape(language)}</span><button type="button" data-ai-copy-code>复制代码</button></div><pre><code>${chatEscape(codeLines.join('\n'))}</code></pre></div>`;
      continue;
    }
    if (/^\s*$/.test(line)) {
      flushParagraph();
      index += 1;
      continue;
    }
    const heading = line.match(/^\s{0,3}(#{1,4})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      flushParagraph();
      const level = heading[1].length;
      result += `<h${level}>${renderInline(heading[2])}</h${level}>`;
      index += 1;
      continue;
    }
    if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      flushParagraph();
      result += '<hr>';
      index += 1;
      continue;
    }
    if (/^\s{0,3}>\s?/.test(line)) {
      flushParagraph();
      const quote = [];
      while (index < lines.length && /^\s{0,3}>\s?/.test(lines[index])) {
        quote.push(lines[index].replace(/^\s{0,3}>\s?/, ''));
        index += 1;
      }
      result += `<blockquote>${quote.map(renderInline).join('<br>')}</blockquote>`;
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      flushParagraph();
      const items = [];
      while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*+]\s+/, ''));
        index += 1;
      }
      result += `<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ul>`;
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      flushParagraph();
      const items = [];
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+[.)]\s+/, ''));
        index += 1;
      }
      result += `<ol>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ol>`;
      continue;
    }
    paragraph.push(line.trim());
    index += 1;
  }
  flushParagraph();
  return result;
}

/* ---------- 界面渲染 ---------- */

function renderEmptyChat() {
  const summary = getStudySummarySafe();
  const total = Number(summary?.totalPomodoros) || 0;
  const streak = Number(summary?.streakDays) || 0;
  const insight = total > 0
    ? `我看到了你本周的 <strong>${total} 个完整番茄</strong>${streak > 0 ? `、连续 ${streak} 天有记录` : ''}。可以让我分析投入结构、复盘进度，或一起安排下一步。`
    : '你本周还没有番茄记录。可以让我帮你规划第一步，或聊聊你的学习目标。';
  return `
    <div class="ai-empty">
      <span class="ai-empty-avatar" aria-hidden="true">元</span>
      <h2>你好，我是拾周 AI 学伴</h2>
      <p>${insight}</p>
      <span class="ai-context-tag">${total > 0 ? '已读取本周学情摘要' : '本周暂无学情记录'}</span>
      <div class="ai-suggestions" aria-label="可以这样问">
        ${CHAT_SUGGESTIONS.map((item, index) => `<button type="button" class="ai-suggestion" data-ai-suggestion="${index}">${chatEscape(item.label)}</button>`).join('')}
      </div>
    </div>`;
}

function renderMessage(message, index, lastIndex) {
  const assistant = message.role === 'assistant';
  const body = assistant ? renderMarkdown(message.content) : chatEscape(message.content);
  const actions = `
    <div class="ai-msg-actions">
      <button type="button" data-ai-copy="${index}" aria-label="复制这条消息">复制</button>
      ${assistant && index === lastIndex && !chatState.busy ? '<button type="button" data-ai-regenerate aria-label="重新生成这条回答">重新生成</button>' : ''}
    </div>`;
  return `
    <article class="ai-msg ${message.role}" data-role="${message.role}">
      <span class="ai-avatar" aria-hidden="true">${assistant ? '元' : '我'}</span>
      <div class="ai-msg-main">
        <div class="ai-bubble">${body}</div>
        ${actions}
      </div>
    </article>`;
}

function renderChatMessages() {
  if (!chatMessagesEl) return;
  if (chatState.messages.length === 0 && !chatState.busy && !chatState.error) {
    chatMessagesEl.innerHTML = renderEmptyChat();
    return;
  }
  const lastIndex = chatState.messages.length - 1;
  let html = chatState.messages.map((message, index) => renderMessage(message, index, lastIndex)).join('');
  if (chatState.busy) {
    html += `
      <article class="ai-msg assistant ai-typing" aria-label="AI 学伴正在思考">
        <span class="ai-avatar" aria-hidden="true">元</span>
        <div class="ai-msg-main"><div class="ai-bubble"><span>正在思考</span><span class="ai-dots" aria-hidden="true"><i></i><i></i><i></i></span></div></div>
      </article>`;
  }
  if (chatState.error) {
    html += `<div class="ai-error" role="alert"><span>${chatEscape(chatState.error.message)}</span><button type="button" data-ai-action="retry">重试</button></div>`;
  }
  chatMessagesEl.innerHTML = html;
}

function scrollChatToBottom() {
  if (!chatMessagesEl) return;
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function autoGrowChatInput() {
  if (!chatInput) return;
  chatInput.style.height = 'auto';
  chatInput.style.height = `${Math.max(44, Math.min(100, chatInput.scrollHeight))}px`;
}

function updateChatControls() {
  if (chatSendButton) chatSendButton.disabled = chatState.busy;
  if (chatInput) chatInput.setAttribute('aria-busy', String(chatState.busy));
  const newButton = chatLayer?.querySelector('.ai-new');
  if (newButton) newButton.disabled = chatState.busy;
}

/* ---------- 网络：只请求 config.js 里的 Worker，不接触 API Key ---------- */

async function requestAiReply(apiMessages) {
  const baseUrl = String(globalThis.SHIZHOU_CONFIG?.workerUrl || '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw { userMessage: 'AI 学伴还没有连接后端：请先在 config.js 中填写 Cloudflare Worker 地址。' };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);
  let response;
  let data = null;
  try {
    response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: apiMessages, studyContext: getStudySummarySafe() }),
      signal: controller.signal,
    });
    try { data = await response.json(); } catch { data = null; }
  } catch (error) {
    throw { userMessage: controller.signal.aborted ? 'AI 学伴思考超时了，请重试。' : '连接不上 AI 学伴，请检查网络或服务地址。', cause: error };
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok || data?.ok !== true || typeof data?.reply !== 'string' || !data.reply.trim()) {
    throw { userMessage: typeof data?.message === 'string' && data.message.trim() ? data.message : 'AI 学伴暂时无法回答，请稍后再试。', status: response.status };
  }
  return data.reply.trim();
}

async function requestChatReply(regenerate = false) {
  if (chatState.busy) return;
  const apiMessages = chatState.messages.map((message) => ({ role: message.role, content: message.content }));
  if (regenerate) {
    if (apiMessages[apiMessages.length - 1]?.role !== 'assistant') return;
    apiMessages.pop();
  }
  if (apiMessages.length === 0 || apiMessages[apiMessages.length - 1].role !== 'user') return;
  chatState.busy = true;
  chatState.error = null;
  updateChatControls();
  renderChatMessages();
  scrollChatToBottom();
  try {
    const reply = await requestAiReply(apiMessages);
    if (regenerate && chatState.messages[chatState.messages.length - 1]?.role === 'assistant') chatState.messages.pop();
    chatState.messages.push({ role: 'assistant', content: reply, createdAt: Date.now() });
    if (chatState.messages.length > CHAT_MAX_STORED) chatState.messages = chatState.messages.slice(-CHAT_MAX_STORED);
    persistChat();
  } catch (error) {
    chatState.error = {
      message: error?.userMessage || 'AI 学伴暂时无法回答，请稍后再试。',
      retryRegenerate: regenerate,
    };
  } finally {
    chatState.busy = false;
    updateChatControls();
    renderChatMessages();
    scrollChatToBottom();
  }
}

function sendChatMessage(text) {
  if (chatState.busy) return;
  const content = String(text ?? '').trim().slice(0, CHAT_MAX_INPUT);
  if (!content) return;
  chatState.messages.push({ role: 'user', content, createdAt: Date.now() });
  chatState.error = null;
  if (chatInput) chatInput.value = '';
  autoGrowChatInput();
  persistChat();
  renderChatMessages();
  scrollChatToBottom();
  requestChatReply(false);
}

async function copyChatText(text, button) {
  const original = button.textContent;
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {
    copied = false;
  }
  if (!copied) {
    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.left = '-9999px';
      document.body.appendChild(helper);
      helper.select();
      copied = document.execCommand('copy');
      helper.remove();
    } catch {
      copied = false;
    }
  }
  button.textContent = copied ? '已复制' : '复制失败';
  setTimeout(() => { if (button.isConnected) button.textContent = original; }, 1400);
}

/* ---------- 打开 / 返回 / 新对话 ---------- */

function openChatDialog() {
  if (!chatDialog) return;
  chatDialog.hidden = false;
  requestAnimationFrame(() => chatDialog.querySelector('.ai-dialog-cancel')?.focus({ preventScroll: true }));
}

function closeChatDialog({ restoreFocus = true } = {}) {
  if (!chatDialog || chatDialog.hidden) return;
  chatDialog.hidden = true;
  if (restoreFocus) chatLayer?.querySelector('.ai-new')?.focus({ preventScroll: true });
}

function openChat() {
  if (!chatLayer || !chatLayer.hidden) return;
  chatState.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  chatLayer.hidden = false;
  document.getElementById('screen').inert = true;
  document.title = '拾周 · AI 学伴';
  renderChatMessages();
  scrollChatToBottom();
  requestAnimationFrame(() => chatLayer.querySelector('.ai-header h1')?.focus({ preventScroll: true }));
}

function closeChat() {
  if (!chatLayer || chatLayer.hidden) return;
  closeChatDialog({ restoreFocus: false });
  chatLayer.hidden = true;
  document.getElementById('screen').inert = false;
  document.title = '拾周 · 学情看板';
  if (chatState.lastFocus?.isConnected) chatState.lastFocus.focus({ preventScroll: true });
}

function startNewChat() {
  if (chatState.busy) return;
  chatState.messages = [];
  chatState.error = null;
  if (chatInput) chatInput.value = '';
  autoGrowChatInput();
  persistChat();
  closeChatDialog({ restoreFocus: false });
  updateChatControls();
  renderChatMessages();
  if (chatInput) chatInput.focus({ preventScroll: true });
}

/* ---------- 事件 ---------- */

function handleChatClick(event) {
  const target = event.target.closest('button');
  if (!target || !chatLayer?.contains(target)) return;
  if (target.dataset.aiSuggestion !== undefined) {
    const suggestion = CHAT_SUGGESTIONS[Number(target.dataset.aiSuggestion)];
    if (suggestion) sendChatMessage(suggestion.prompt);
    return;
  }
  if (target.dataset.aiCopy !== undefined) {
    const message = chatState.messages[Number(target.dataset.aiCopy)];
    if (message) copyChatText(message.content, target);
    return;
  }
  if (target.hasAttribute('data-ai-copy-code')) {
    const code = target.closest('.ai-code')?.querySelector('pre code')?.textContent || '';
    copyChatText(code, target);
    return;
  }
  if (target.hasAttribute('data-ai-regenerate')) {
    if (!chatState.busy) requestChatReply(true);
    return;
  }
  const action = target.dataset.aiAction;
  if (action === 'close') closeChat();
  else if (action === 'new') {
    if (chatState.busy) return;
    if (chatState.messages.length === 0 && !chatState.error) return;
    openChatDialog();
  } else if (action === 'cancel-new') closeChatDialog();
  else if (action === 'confirm-new') startNewChat();
  else if (action === 'retry') {
    if (chatState.busy || !chatState.error) return;
    const regenerate = Boolean(chatState.error.retryRegenerate);
    chatState.error = null;
    renderChatMessages();
    requestChatReply(regenerate);
  }
}

function initialiseChat() {
  if (chatState.initialised || !chatLayer) return;
  chatState.initialised = true;
  chatState.messages = loadChatMessages();
  chatLayer.addEventListener('click', handleChatClick);
  chatForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (chatState.busy) return;
    sendChatMessage(chatInput?.value || '');
  });
  chatInput?.addEventListener('input', () => {
    autoGrowChatInput();
    if (chatState.error) {
      chatState.error = null;
      renderChatMessages();
      scrollChatToBottom();
    }
  });
  chatInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      chatForm?.requestSubmit();
    }
  });
  chatLayer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && chatDialog && !chatDialog.hidden) {
      event.preventDefault();
      closeChatDialog();
    }
  });
  renderChatMessages();
  updateChatControls();
  autoGrowChatInput();
  Object.defineProperty(globalThis, '__SHIZHOU_CHAT__', {
    value: Object.freeze({ open: openChat, close: closeChat }),
    configurable: false,
    writable: false,
  });
}

initialiseChat();
