/* 拾周 · 可运行原型前端
 * 零依赖单页应用：所有状态保存在当前浏览器的 localStorage。
 * 页面流转：看板 → 专注 → 生成中 → 诊断/计划 → 采纳。
 */

const STORAGE_KEY = 'shizhou.prototype.v2';
const TOTAL_MS = 25 * 60 * 1000;
const FOCUS_RADIUS = 102;
const FOCUS_CIRCUMFERENCE = 2 * Math.PI * FOCUS_RADIUS;
// 原型时钟对齐界面草图的示例周：今天是 2026.12.06（周日），随后按真实时间流逝。
const DEMO_ANCHOR = new Date(2026, 11, 6, 21, 0, 0).getTime();
const CLOCK_OFFSET = DEMO_ANCHOR - Date.now();
function currentTime() {
  return Date.now() + CLOCK_OFFSET;
}
const SUBJECT_NAMES = ['数学', '英语', '专业课', '政治'];
const SUBJECT_META = {
  数学: { color: '#2c6b56', soft: '#e3efe8' },
  英语: { color: '#d3694d', soft: '#fbeae2' },
  专业课: { color: '#b98731', soft: '#f7efd8' },
  政治: { color: '#5877a3', soft: '#e8eff8' },
};
const WEEKDAY_NAMES = ['', '一', '二', '三', '四', '五', '六', '日'];
const GEN_STEPS = ['分析学科投入结构', '对齐目标与提分优先级', '分配每日番茄钟…'];
const ENGINE_BADGES = { local: '本地规则', deepseek: 'DeepSeek', basic: '基础版' };
const MAX_STATS_POMODOROS = 200;
const LOGO_SVG = [
  '<svg viewBox="0 0 44 44" fill="none" aria-hidden="true">',
  '<circle cx="22" cy="25" r="15" fill="#E66D50"/>',
  '<path d="M22 12.5c-4.4-3.8-9.5-2.3-10.6-1.4 2.6.5 4.1 2.3 4.7 4.3-2.7-.9-5.7-.3-7.1.6 3 .2 5.5 1.9 6.4 3.9 1.4 3.6 3.5 7.1 6.6 9.1 3.1-2 5.2-5.5 6.6-9.1.9-2 3.4-3.7 6.4-3.9-1.4-.9-4.4-1.5-7.1-.6.6-2 2.1-3.8 4.7-4.3-1.1-.9-6.2-2.4-10.6 1.4Z" fill="#A8D5B4"/>',
  '<path d="M16 25.5c2.6 2.8 5.2 2.8 8 0" stroke="#FFF7EA" stroke-width="2.3" stroke-linecap="round"/>',
  '</svg>',
].join('');

const ICON_PATHS = {
  sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15Z"/>',
  'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  'arrow-left': '<path d="M19 12H5m6-6-6 6 6 6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  play: '<path d="M8 5v14l11-7-11-7Z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.2M12 16.4v.1"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  focus: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.4"/><path d="M12 12h.01"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M4 12h5M13 12h7"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/><circle cx="11" cy="12" r="2"/>',
  more: '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  shield: '<path d="M12 3 4.5 6v5.8c0 4.4 3 7.5 7.5 9.2 4.5-1.7 7.5-4.8 7.5-9.2V6L12 3Z"/><path d="m8.7 12 2.2 2.2 4.4-4.5"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  wifiOff: '<path d="M3 3l18 18M8.5 8.7A11 11 0 0 1 19.4 9M5 12.6a15 15 0 0 1 4.8-2.8M8.6 16a5.5 5.5 0 0 1 6.8 0M12 20h.01"/>',
  zap: '<path d="M13 2 4.5 13.5H11l-1 8.5 8.5-12H12l1-8Z"/>',
  database: '<ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6M4.5 11.5v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/>',
  erase: '<path d="m4 15 8.6-9a2 2 0 0 1 2.8 0l3.7 3.5a2 2 0 0 1 0 2.8L12 21H7l-3-3a2 2 0 0 1 0-3Z"/><path d="m9 11 6 6M12 21h8"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.3-5.8L3.5 8.5M3.5 4v4.5H8"/><path d="M12 7.5V12l3 2"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0 0-3L17 5a2.1 2.1 0 0 0-3 0L3.5 15.5V20"/><path d="m13 6 5 5"/>',
  leaf: '<path d="M20 4c-8 0-14 4.3-14 10.5 0 1.5.4 3 1.2 4.2C9.2 14 12.7 11 17 9c-3.4 2.8-6.2 6.4-7.5 11C16 21.3 20 16 20 4Z"/>',
};

function icon(name, size = 18, strokeWidth = 1.8) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

let idCounter = 0;
function makeId(prefix) {
  if (globalThis.crypto?.randomUUID) return `${prefix}-${globalThis.crypto.randomUUID()}`;
  idCounter += 1;
  return `${prefix}-${currentTime().toString(36)}-${idCounter}`;
}

function startOfDay(timestamp) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function addDays(timestamp, count) {
  const date = new Date(timestamp);
  date.setDate(date.getDate() + count);
  return date.getTime();
}

function dateKey(timestamp) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function shortDate(timestamp) {
  const date = new Date(timestamp);
  return `${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`;
}

function rangeLabel(start, end) {
  return `${shortDate(start)}–${shortDate(end)}`;
}

function getCurrentWindow(now = currentTime()) {
  const today = startOfDay(now);
  return { start: addDays(today, -6), end: today };
}

function getNextWindow(now = currentTime()) {
  const today = startOfDay(now);
  return { start: addDays(today, 1), end: addDays(today, 7) };
}

function relativeDayLabel(timestamp) {
  const diff = Math.round((startOfDay(currentTime()) - startOfDay(timestamp)) / 86400000);
  if (diff === 0) return '今天';
  if (diff === 1) return '昨天';
  return `周${WEEKDAY_NAMES[new Date(timestamp).getDay() || 7]}`;
}

function parseDateKey(key) {
  const parts = String(key).split('-').map(Number);
  if (parts.length !== 3 || parts.some((value) => !Number.isInteger(value))) return NaN;
  return new Date(parts[0], parts[1] - 1, parts[2]).getTime();
}

function subjectMeta(name) {
  return SUBJECT_META[name] || { color: '#667c70', soft: '#e9efeb' };
}

function compactDuration(minutes) {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h${pad2(mins)}m`;
}

function spacedDuration(minutes) {
  const safe = Math.max(0, Math.round(minutes));
  return `${Math.floor(safe / 60)}h ${pad2(safe % 60)}m`;
}

function signedDuration(minutes) {
  if (minutes === 0) return '持平';
  return `${minutes > 0 ? '+' : '−'}${compactDuration(Math.abs(minutes))}`;
}

function integerPercents(counts, total) {
  if (!total) return new Map();
  const rows = counts.map((row, index) => {
    const raw = (row.count / total) * 100;
    return { name: row.name, index, raw, floor: Math.floor(raw), remainder: raw - Math.floor(raw) };
  });
  let left = 100 - rows.reduce((sum, row) => sum + row.floor, 0);
  [...rows]
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .forEach((row) => {
      if (left > 0) {
        row.floor += 1;
        left -= 1;
      }
    });
  return new Map(rows.map((row) => [row.name, row.floor]));
}

function smoothSubjectSequence(counts) {
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const current = Object.fromEntries(Object.keys(counts).map((key) => [key, 0]));
  const sequence = [];
  for (let i = 0; i < total; i += 1) {
    let pick = null;
    for (const name of SUBJECT_NAMES) {
      current[name] += counts[name] || 0;
      if (pick === null || current[name] > current[pick]) pick = name;
    }
    current[pick] -= total;
    sequence.push(pick);
  }
  return sequence;
}

const SEED_TASKS = {
  数学: ['真题错题复盘', '真题错题复盘', '基础题限时训练', '公式与定理回顾'],
  英语: ['阅读精读 + 生词', '听力精听', '阅读精读 + 生词', '翻译逐句拆解'],
  专业课: ['框架默写 + 真题', '错题回看与整理', '框架默写 + 真题'],
  政治: ['选择题 + 时政', '选择题 + 时政'],
};

function makeSeedSessions(now = currentTime()) {
  const counts = { 数学: 14, 英语: 7, 专业课: 5, 政治: 2 };
  const sequence = smoothSubjectSequence(counts);
  const lastMath = sequence.lastIndexOf('数学');
  [sequence[lastMath], sequence[sequence.length - 1]] = [sequence[sequence.length - 1], sequence[lastMath]];
  const perDay = [5, 6, 5, 6, 6];
  const occurrence = { 数学: 0, 英语: 0, 专业课: 0, 政治: 0 };
  const sessions = [];
  let cursor = 0;
  const today = startOfDay(now);
  for (let day = 0; day < perDay.length; day += 1) {
    const dayBase = addDays(today, day - 5);
    for (let j = 0; j < perDay[day]; j += 1) {
      const subject = sequence[cursor];
      const tasks = SEED_TASKS[subject];
      const task = tasks[occurrence[subject] % tasks.length];
      occurrence[subject] += 1;
      const start = new Date(dayBase);
      start.setHours(j < 3 ? 9 : 17, j < 3 ? j * 20 : (j - 3) * 20, 0, 0);
      const endedAt = start.getTime() + TOTAL_MS;
      sessions.push({
        id: `seed-${cursor + 1}`,
        subject,
        task,
        startedAt: start.getTime(),
        endedAt,
        durationMin: 25,
        status: 'completed',
        seeded: true,
      });
      cursor += 1;
    }
  }
  return sessions;
}

function freshState({ empty = false } = {}) {
  return {
    version: 1,
    goal: { title: '12 月冲刺', target: '目标分 380+' },
    sessions: empty ? [] : makeSeedSessions(),
    previousTotal: empty ? 0 : 25,
    acceptedPlan: null,
    draftPlan: null,
    focus: null,
    pendingRequest: null,
    demo: { failNext: false, timeoutNext: false },
  };
}

function normalizeLoadedState(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.sessions)) return freshState();
  const base = freshState({ empty: true });
  const sessions = raw.sessions.filter((session) => session && typeof session.id === 'string'
    && typeof session.subject === 'string' && ['completed', 'interrupted'].includes(session.status)
    && Number.isFinite(session.endedAt) && Number.isFinite(session.startedAt));
  return {
    ...base,
    goal: {
      title: typeof raw.goal?.title === 'string' && raw.goal.title.trim() ? raw.goal.title.trim().slice(0, 30) : base.goal.title,
      target: typeof raw.goal?.target === 'string' && raw.goal.target.trim() ? raw.goal.target.trim().slice(0, 30) : base.goal.target,
    },
    sessions,
    previousTotal: Number.isFinite(raw.previousTotal) && raw.previousTotal >= 0 ? raw.previousTotal : 0,
    acceptedPlan: raw.acceptedPlan && Array.isArray(raw.acceptedPlan.items) ? raw.acceptedPlan : null,
    draftPlan: raw.draftPlan && Array.isArray(raw.draftPlan.items) ? raw.draftPlan : null,
    focus: raw.focus && typeof raw.focus.id === 'string' ? raw.focus : null,
    pendingRequest: raw.pendingRequest && raw.pendingRequest.requestId && raw.pendingRequest.snapshot ? raw.pendingRequest : null,
    demo: {
      failNext: Boolean(raw.demo?.failNext),
      timeoutNext: Boolean(raw.demo?.timeoutNext),
    },
  };
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshState();
    return normalizeLoadedState(JSON.parse(raw));
  } catch {
    return freshState();
  }
}

let state = loadState();
const ui = {
  screen: 'dashboard',
  resultMode: 'draft',
  evidenceOpen: false,
  failure: null,
  focusDraft: null,
  lastSuggestedTask: '',
  sheet: null,
  activeGeneration: null,
  genToken: 0,
  lastFocused: null,
  meta: { online: true, aiConfigured: false, model: null, offline: false },
};

const screenRoot = document.getElementById('screen');
const sheetRoot = document.getElementById('sheet-root');
const toastRoot = document.getElementById('toast-root');

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式或存储已满时仍允许继续体验，刷新后数据会丢失。
  }
}

function brandMini() {
  return `<div class="mini-brand"><span class="brand-tomato">${LOGO_SVG}</span><span>拾周</span><span class="brand-divider"></span><small>AI 学习规划</small></div>`;
}

function getStats(now = currentTime()) {
  const windowRange = getCurrentWindow(now);
  const endExclusive = addDays(windowRange.end, 1);
  const completed = state.sessions
    .filter((session) => session.status === 'completed' && session.endedAt >= windowRange.start && session.endedAt < endExclusive)
    .sort((a, b) => b.endedAt - a.endedAt);
  const total = completed.length;
  const countMap = new Map();
  for (const session of completed) countMap.set(session.subject, (countMap.get(session.subject) || 0) + 1);
  const order = [...SUBJECT_NAMES, ...Array.from(countMap.keys()).filter((name) => !SUBJECT_NAMES.includes(name))];
  const counts = Array.from(countMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || order.indexOf(a.name) - order.indexOf(b.name));
  const percentages = integerPercents(counts, total);

  const activeDays = new Set(completed.map((session) => dateKey(session.endedAt)));
  let streak = 0;
  let running = 0;
  for (let i = 0; i < 7; i += 1) {
    if (activeDays.has(dateKey(addDays(windowRange.start, i)))) {
      running += 1;
      streak = Math.max(streak, running);
    } else {
      running = 0;
    }
  }
  const interrupted = state.sessions.filter((session) => session.status === 'interrupted'
    && session.endedAt >= windowRange.start && session.endedAt < endExclusive).length;
  const taskMap = new Map();
  for (const session of completed) {
    const task = session.task || '专注学习';
    const key = `${session.subject}\u0000${task}`;
    const row = taskMap.get(key) || { subject: session.subject, task, count: 0 };
    row.count += 1;
    taskMap.set(key, row);
  }
  const recentTasks = Array.from(taskMap.values()).sort((a, b) => b.count - a.count);
  const trend = state.previousTotal > 0 ? Math.round(((total - state.previousTotal) / state.previousTotal) * 100) : null;
  return {
    window: windowRange,
    total,
    counts,
    percentages,
    streak,
    interrupted,
    recentTasks,
    trend,
    last: completed[0] || null,
    completed,
  };
}

function buildSnapshot(stats) {
  return {
    goal: { title: state.goal.title, target: state.goal.target },
    total: stats.total,
    subjectCounts: stats.counts.map((row) => ({ subject: row.name, count: row.count })),
    recentTasks: stats.recentTasks.slice(0, 6).map((row) => ({ subject: row.subject, task: row.task, count: row.count })),
  };
}

/**
 * 给「AI 学伴」的只读汇总快照：不包含原始时间戳、身份信息或演示开关。
 * 每次发消息时即时读取，所以刚修改的学情/番茄钟/计划会立刻成为 AI 的上下文。
 */
function getAiStudySummary() {
  const stats = getStats();
  const plan = state.draftPlan || state.acceptedPlan;
  return {
    goal: { title: state.goal.title, target: state.goal.target },
    totalPomodoros: stats.total,
    totalMinutes: stats.total * 25,
    duration: spacedDuration(stats.total * 25),
    streakDays: stats.streak,
    subjects: stats.counts.map((row) => ({
      subject: row.name,
      count: row.count,
      percent: stats.percentages.get(row.name) || 0,
    })),
    plan: plan ? {
      status: plan.status === 'accepted' ? 'accepted' : 'draft',
      totalPomodoros: plan.totalPomodoros,
      limit: plan.limit,
      diagnosis: plan.diagnosis,
      items: plan.items.slice(0, 5).map((item) => ({
        subject: item.subject,
        task: item.task,
        pomodoros: item.pomodoros,
        weekdays: item.weekdays,
      })),
    } : null,
  };
}

function lastTaskForSubject(subject) {
  const last = getStats().completed.find((session) => session.subject === subject);
  return last?.task || '';
}

function formatWeekdays(weekdays) {
  const clean = [...new Set((weekdays || []).map(Number).filter((day) => day >= 1 && day <= 7))].sort((a, b) => a - b);
  if (!clean.length) return '按自己的节奏安排';
  return `周${clean.map((day) => WEEKDAY_NAMES[day]).join(' / ')}`;
}

function engineLabel(plan) {
  return ENGINE_BADGES[plan.engine] || 'AI 规划';
}

function engineFootnote(plan) {
  if (plan.engine === 'deepseek') return `AI 建议仅供参考 · DeepSeek${plan.model ? `（${plan.model}）` : ''} 生成，已通过结构与总量校验`;
  if (plan.engine === 'basic') return 'AI 建议仅供参考 · 在线模型校验未通过，已降级为基础版规则计划';
  return 'AI 建议仅供参考 · 当前由本地规则引擎演示生成，未调用远程模型';
}

function deltaInfo(total, currentTotal) {
  const diff = (total - currentTotal) * 25;
  return {
    diff,
    down: diff < 0,
    text: diff === 0 ? '与本周持平' : `较本周 ${signedDuration(diff)}`,
  };
}

function renderBrandTopline() {
  return `<div class="app-topline">${brandMini()}<button type="button" class="icon-button" data-action="open-demo" aria-label="打开演示工具" title="演示工具">${icon('more', 19)}</button></div>`;
}

function engineDisclaimer(plan) {
  return `<span>${engineFootnote(plan)}</span>${plan.fallbackReason ? `<span>${esc(plan.fallbackReason)}</span>` : ''}`;
}

/* -------------------------------------------------------------------------- */
/* 学情看板                                                                   */
/* -------------------------------------------------------------------------- */

function renderDashboard() {
  const stats = getStats();
  const total = stats.total;
  const totalMinutes = total * 25;
  const activeFocus = state.focus && ['running', 'paused'].includes(state.focus.status) ? state.focus : null;
  const trendHtml = stats.trend !== null
    ? `<span class="trend-pill ${stats.trend < 0 ? 'is-down' : ''}"><span aria-hidden="true">${stats.trend > 0 ? '↗' : stats.trend < 0 ? '↘' : '→'}</span> 较上周 ${stats.trend > 0 ? '+' : ''}${stats.trend}%</span>`
    : '';
  const heroMeta = total > 0
    ? `<span class="meta-icon">${icon('check', 13, 2.3)}</span><span>${total} 个完整番茄</span>${stats.streak > 0 ? `<i class="meta-sep"></i><span>连续 ${stats.streak} 天有记录</span>` : ''}`
    : `<span class="meta-icon">${icon('history', 13, 1.9)}</span><span>${total} 个完整番茄</span><i class="meta-sep"></i><span>完成第 1 个后开始统计</span>`;
  const hero = `
    <section class="hero-stat ${total === 0 ? 'is-empty' : ''}" aria-label="本周学习总时长 ${spacedDuration(totalMinutes)}">
      <div class="hero-top">
        <span class="hero-label">本周学习总时长</span>
        ${trendHtml}
      </div>
      <div class="hero-number" aria-hidden="true"><span>${Math.floor(totalMinutes / 60)}</span><small>h</small><span>${pad2(totalMinutes % 60)}</span><small>m</small></div>
      <div class="hero-meta">${heroMeta}</div>
    </section>`;

  let shareBody;
  if (total === 0) {
    shareBody = `
      <div class="empty-ring" aria-hidden="true">0</div>
      <p class="empty-title">本周还没有番茄钟记录</p>
      <p class="empty-desc">完成 1 个番茄后，这里会出现科目占比</p>`;
  } else {
    const rows = stats.counts.map((row) => {
      const meta = subjectMeta(row.name);
      const percent = stats.percentages.get(row.name) || 0;
      const rawPercent = Math.max(0, Math.min(100, (row.count / total) * 100));
      return `
        <div class="subject-row" style="--subject-color:${meta.color}">
          <span class="subject-name"><i class="subject-dot"></i>${esc(row.name)}</span>
          <div class="bar-track" role="img" aria-label="${esc(row.name)}占 ${percent}%"><div class="bar-fill" style="width:${rawPercent.toFixed(2)}%"></div></div>
          <span class="subject-percent">${percent}%</span>
          <span class="subject-count">${row.count} 个</span>
        </div>`;
    }).join('');
    shareBody = `
      <div class="subject-list">${rows}</div>
      <div class="share-foot">
        <span>合计 <strong>${total}</strong> 个完整番茄</span>
        <span>${stats.interrupted > 0 ? `另有 ${stats.interrupted} 次中断未计入` : '1 个番茄 = 25 分钟'}</span>
      </div>`;
  }

  const shareCard = `
    <section class="share-card ${total === 0 ? 'is-empty' : ''}" aria-label="各科目番茄钟占比">
      <div class="share-head">
        <h2>各科目番茄钟占比</h2>
        ${total > 0 ? `<button type="button" class="mini-link" data-action="open-backfill">＋ 补录</button>` : ''}
      </div>
      ${shareBody}
    </section>`;

  const goalRow = `
    <button type="button" class="goal-row" data-action="edit-goal" aria-label="本周目标：${esc(state.goal.title)}，${esc(state.goal.target)}，点击调整">
      <span class="goal-label">本周目标</span>
      <span class="goal-text">${esc(state.goal.title)}<i>/</i>${esc(state.goal.target)}</span>
      ${icon('chevron-right', 16, 1.8)}
    </button>`;

  let focusCard = '';
  if (activeFocus) {
    const paused = activeFocus.status === 'paused';
    const remainingText = formatClock(getRemainingMs(activeFocus));
    focusCard = `
      <button type="button" class="focus-entry is-active" data-action="open-focus" aria-label="${paused ? '专注已暂停，继续' : '专注进行中，查看'}：${esc(activeFocus.subject)}，${esc(activeFocus.task)}">
        <span class="focus-icon">${icon('focus', 22, 1.9)}</span>
        <span class="focus-copy">
          <span class="focus-label"><i class="focus-pulse"></i>${paused ? '专注已暂停' : '专注进行中'}</span>
          <strong class="focus-time" data-focus-time>${remainingText}</strong>
          <span class="focus-last">${esc(activeFocus.subject)} / ${esc(activeFocus.task)}</span>
        </span>
        <span class="focus-go">${paused ? '继续' : '查看'}${icon('chevron-right', 13, 2)}</span>
      </button>`;
  } else {
    const last = stats.last;
    const lastLine = last ? `上次：${last.subject} / ${last.task || '专注学习'}` : '还没有专注记录，从这一轮开始';
    focusCard = `
      <button type="button" class="focus-entry" data-action="open-focus" aria-label="开始专注，固定 25 分钟。${esc(lastLine)}">
        <span class="focus-icon">${icon('focus', 22, 1.9)}</span>
        <span class="focus-copy">
          <span class="focus-label">开始专注</span>
          <strong class="focus-time">25:00</strong>
          <span class="focus-last">${esc(lastLine)}</span>
        </span>
        <span class="focus-go">开始${icon('arrow-right', 13, 2)}</span>
      </button>`;
  }

  let callouts = '';
  if (state.acceptedPlan) {
    callouts += `
      <button type="button" class="callout callout-accepted" data-action="view-accepted">
        <span class="callout-icon">${icon('check', 17, 2.2)}</span>
        <span class="callout-copy"><small>已加入待办</small><strong>下周行动计划 · ${state.acceptedPlan.totalPomodoros} 个番茄</strong></span>
        <span class="callout-tail">查看 ${icon('chevron-right', 12, 2)}</span>
      </button>`;
  }
  if (state.draftPlan) {
    callouts += `
      <button type="button" class="callout callout-draft" data-action="view-draft">
        <span class="callout-icon">${icon('sparkles', 17, 1.8)}</span>
        <span class="callout-copy"><small>待确认草稿</small><strong>下周计划 · ${state.draftPlan.totalPomodoros} 个番茄已排好</strong></span>
        <span class="callout-tail">继续调整 ${icon('chevron-right', 12, 2)}</span>
      </button>`;
  }

  let footer;
  const demoArmed = state.demo.failNext || state.demo.timeoutNext;
  if (total === 0) {
    footer = `
      <button type="button" class="btn btn-primary btn-generate" data-action="open-focus">
        <span class="btn-orb">${icon('play', 16)}</span>
        <span class="btn-label">去开始第一个番茄钟</span>
        <span class="btn-arrow">${icon('arrow-right', 18, 1.9)}</span>
      </button>
      <button type="button" class="secondary-regenerate" data-action="open-backfill">已有学习记录？手动补录 →</button>`;
  } else if (state.draftPlan) {
    footer = `
      <button type="button" class="btn btn-primary btn-generate is-resume" data-action="view-draft">
        <span class="btn-orb">${icon('sparkles', 17, 1.8)}</span>
        <span class="btn-label">继续调整下周计划</span>
        <span class="btn-arrow">${icon('arrow-right', 18, 1.9)}</span>
      </button>
      <button type="button" class="secondary-regenerate" data-action="ask-regenerate">舍弃草稿，重新生成一版</button>`;
  } else {
    const hint = demoArmed
      ? `<p class="generate-hint is-armed">演示提示：下次生成将模拟${state.demo.failNext ? '网络失败' : '超时'}，仅生效一次</p>`
      : `<p class="generate-hint">${ui.meta.aiConfigured ? '预计 8–12 秒 · 由 DeepSeek 结合目标与数据生成' : '预计 3–4 秒 · 结合目标与本周数据生成'}</p>`;
    footer = `
      <button type="button" class="btn btn-primary btn-generate" data-action="generate">
        <span class="btn-orb">${icon('sparkles', 17, 1.8)}</span>
        <span class="btn-label">${state.acceptedPlan ? '生成新一版计划' : '生成下周计划'}</span>
        <span class="btn-arrow">${icon('arrow-right', 18, 1.9)}</span>
      </button>
      ${hint}`;
  }

  return `
    <div class="view dashboard-view">
      <div class="view-scroll dashboard-scroll">
        ${renderBrandTopline()}
        <header class="dashboard-heading">
          <div>
            <p class="eyebrow">WEEKLY OVERVIEW</p>
            <h1 tabindex="-1" data-autofocus>学情看板</h1>
          </div>
          <div class="week-chip" aria-label="本周 ${rangeLabel(stats.window.start, stats.window.end)}">
            <span class="week-dot"></span>
            <div><small>本周</small><strong>${rangeLabel(stats.window.start, stats.window.end)}</strong></div>
          </div>
        </header>
        ${hero}
        ${shareCard}
        ${goalRow}
        ${focusCard}
        ${callouts}
        ${footer}
        <button type="button" class="prototype-link" data-action="open-demo">${icon('more', 15, 1.8)} 原型演示工具 · 空态 / 失败 / 快进计时</button>
      </div>
    </div>`;
}

/* -------------------------------------------------------------------------- */
/* 专注与番茄钟                                                               */
/* -------------------------------------------------------------------------- */

function getRemainingMs(focus, now = currentTime()) {
  if (!focus) return 0;
  if (focus.status === 'running') return Math.max(0, focus.targetEndAt - now);
  if (focus.status === 'paused') return Math.max(0, focus.remainingMs || 0);
  return 0;
}

function formatClock(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${pad2(Math.floor(seconds / 60))}:${pad2(seconds % 60)}`;
}

function timerSvg(progressFraction = 1) {
  const fraction = Math.max(0, Math.min(1, progressFraction));
  const offset = FOCUS_CIRCUMFERENCE * (1 - fraction);
  return `
    <svg class="timer-ring" viewBox="0 0 240 240" aria-hidden="true">
      <defs>
        <linearGradient id="ring-gradient" x1="26" y1="24" x2="214" y2="216" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#f0a07d"/><stop offset=".48" stop-color="#e36d51"/><stop offset="1" stop-color="#d6a04d"/>
        </linearGradient>
      </defs>
      <circle class="ring-track" cx="120" cy="120" r="${FOCUS_RADIUS}"/>
      <circle class="ring-progress" data-ring-progress cx="120" cy="120" r="${FOCUS_RADIUS}" stroke-dasharray="${FOCUS_CIRCUMFERENCE.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 120 120)"/>
    </svg>`;
}

function ensureFocusDraft() {
  if (state.focus && ['running', 'paused'].includes(state.focus.status)) return null;
  if (!ui.focusDraft) {
    const last = getStats().last;
    const subject = last?.subject && SUBJECT_NAMES.includes(last.subject) ? last.subject : '数学';
    ui.focusDraft = { subject, task: last?.task || '' };
    ui.lastSuggestedTask = ui.focusDraft.task;
  }
  return ui.focusDraft;
}

function renderFocusPrep() {
  const draft = ensureFocusDraft();
  const pills = SUBJECT_NAMES.map((subject) => {
    const meta = subjectMeta(subject);
    const selected = draft.subject === subject;
    return `<button type="button" class="subject-pill" style="--subject-color:${meta.color}" data-action="choose-focus-subject" data-subject="${esc(subject)}" aria-pressed="${selected}"><i class="subject-dot"></i>${esc(subject)}</button>`;
  }).join('');
  return `
    <div class="view focus-view">
      <div class="view-scroll focus-scroll">
        <div class="top-nav">
          <button type="button" class="nav-back" data-action="go-dashboard">${icon('arrow-left', 17, 1.9)}看板</button>
          <span class="nav-context">专注 · 固定 25 分钟</span>
        </div>
        <div class="focus-intro">
          <p class="eyebrow">ONE THING AT A TIME</p>
          <h1 tabindex="-1" data-autofocus>这一轮，只专注一件事。</h1>
        </div>
        <div class="timer-face is-idle" role="timer" aria-label="番茄钟，25 分钟">
          ${timerSvg(1)}
          <div class="timer-center"><span class="timer-kicker">一个番茄</span><strong>25:00</strong><span class="timer-unit">分钟 · 专注时间</span></div>
        </div>
        <div class="focus-form">
          <fieldset class="subject-fieldset">
            <legend class="field-caption">选择科目 <small>必填</small></legend>
            <div class="subject-pills">${pills}</div>
          </fieldset>
          <div class="field-block">
            <label class="field-caption" for="focus-task">具体任务 <small>选填 · 最多 30 字</small></label>
            <input type="text" class="text-input" id="focus-task" name="focusTask" maxlength="30" autocomplete="off" placeholder="例如：真题错题复盘" value="${esc(draft.task)}">
          </div>
        </div>
        <p class="focus-tip">${icon('clock', 13, 1.8)} 计时按真实时间校准，最小化回看板也不会中断。</p>
      </div>
      <div class="bottom-bar">
        <button type="button" class="btn btn-primary btn-block" data-action="start-focus">${icon('play', 17)}开始这轮专注</button>
      </div>
    </div>`;
}

function renderFocusActive(focus) {
  const paused = focus.status === 'paused';
  const remaining = getRemainingMs(focus);
  const fraction = remaining / TOTAL_MS;
  const meta = subjectMeta(focus.subject);
  return `
    <div class="view focus-view focus-active-view">
      <div class="view-scroll focus-scroll">
        <div class="top-nav">
          <button type="button" class="nav-back" data-action="minimize-focus">${icon('arrow-left', 17, 1.9)}看板</button>
          <span class="nav-context">${paused ? '已暂停 · 随时继续' : '专注中 · 计时校准已开启'}</span>
        </div>
        <div class="focus-intro is-centered">
          <p class="eyebrow">${paused ? 'PAUSE & BREATHE' : 'IN THE ZONE'}</p>
          <h1 tabindex="-1" data-autofocus>${paused ? '已暂停，准备好再继续。' : '此刻，只做这一件事。'}</h1>
        </div>
        <div class="timer-face is-active ${paused ? 'is-paused' : ''}" role="timer" aria-label="剩余专注时间">
          ${timerSvg(fraction)}
          <div class="timer-center"><span class="timer-kicker">${paused ? '计时已暂停' : '剩余时间'}</span><strong data-focus-time>${formatClock(remaining)}</strong><span class="timer-unit">${paused ? '休息一下，再继续' : '保持专注，慢慢来'}</span></div>
        </div>
        <div class="focus-session">
          <span class="subject-badge" style="--subject-color:${meta.color};--subject-soft:${meta.soft}"><i class="subject-dot"></i>${esc(focus.subject)}</span>
          <h2>${esc(focus.task || '专注学习')}</h2>
          <p>完成即记 1 个完整番茄 · 随时可以暂停</p>
        </div>
        <p class="focus-tip">${icon('clock', 13, 1.8)} ${paused ? '已暂停，不会消耗专注时间；准备好再继续。' : '离开页面也不会停表；回来时按真实时间继续。'}</p>
      </div>
      <div class="bottom-bar focus-controls">
        <button type="button" class="btn btn-primary btn-block" data-action="toggle-focus">${paused ? `${icon('play', 17)}继续专注` : `${icon('pause', 17)}暂停一下`}</button>
        <button type="button" class="btn-text" data-action="ask-end-focus">结束这一轮</button>
      </div>
    </div>`;
}

function renderFocusDone(focus) {
  return `
    <div class="view focus-view focus-done-view">
      <div class="view-scroll focus-scroll">
        <div class="app-topline">${brandMini()}<span class="nav-context">已完成</span></div>
        <div class="focus-intro is-centered is-done">
          <p class="eyebrow">WELL DONE</p>
          <h1 tabindex="-1" data-autofocus>这一轮，专注完成。</h1>
        </div>
        <div class="timer-face is-done" role="img" aria-label="已完成 1 个番茄">
          ${timerSvg(1)}
          <div class="timer-center"><span class="done-check">${icon('check', 26, 2.4)}</span><strong class="done-plus">+1</strong><span class="timer-unit">个完整番茄已入账</span></div>
        </div>
        <div class="done-summary">
          <span class="done-summary-icon">${icon('leaf', 18, 1.8)}</span>
          <div class="done-summary-copy"><strong>${esc(focus.subject)} / ${esc(focus.task || '专注学习')}</strong><span>专注 25 分钟 · 已计入本周看板与下一次规划</span></div>
        </div>
      </div>
      <div class="bottom-bar">
        <button type="button" class="btn btn-primary btn-block" data-action="accept-focus">${icon('check', 17, 2.1)}收下这 1 个番茄</button>
      </div>
    </div>`;
}

function renderFocus() {
  if (state.focus && ['running', 'paused'].includes(state.focus.status)) return renderFocusActive(state.focus);
  if (state.focus && state.focus.status === 'completed') return renderFocusDone(state.focus);
  return renderFocusPrep();
}

function updateFocusDom() {
  const focus = state.focus;
  if (!focus || !['running', 'paused'].includes(focus.status)) return;
  const remaining = getRemainingMs(focus);
  document.querySelectorAll('[data-focus-time]').forEach((el) => {
    el.textContent = formatClock(remaining);
  });
  const ring = document.querySelector('[data-ring-progress]');
  if (ring) ring.style.strokeDashoffset = String(FOCUS_CIRCUMFERENCE * (1 - remaining / TOTAL_MS));
}

function startFocus() {
  if (state.focus && ['running', 'paused'].includes(state.focus.status)) {
    ui.screen = 'focus';
    renderApp();
    return;
  }
  const draft = ui.focusDraft || ensureFocusDraft();
  const subject = draft?.subject && SUBJECT_NAMES.includes(draft.subject) ? draft.subject : '数学';
  const input = document.getElementById('focus-task');
  const task = (input?.value ?? draft?.task ?? '').trim().slice(0, 30) || '专注学习';
  const now = currentTime();
  state.focus = {
    id: makeId('focus'),
    status: 'running',
    subject,
    task,
    startedAt: now,
    targetEndAt: now + TOTAL_MS,
    remainingMs: TOTAL_MS,
    totalMs: TOTAL_MS,
  };
  ui.focusDraft = null;
  ui.lastSuggestedTask = '';
  saveState();
  ui.screen = 'focus';
  renderApp();
}

function toggleFocus() {
  const focus = state.focus;
  if (!focus || !['running', 'paused'].includes(focus.status)) return;
  if (focus.status === 'running') {
    const remaining = getRemainingMs(focus);
    if (remaining <= 0) {
      completeFocus(focus);
      return;
    }
    focus.status = 'paused';
    focus.remainingMs = remaining;
    focus.targetEndAt = null;
  } else {
    focus.status = 'running';
    focus.targetEndAt = currentTime() + Math.max(0, focus.remainingMs || 0);
  }
  saveState();
  renderApp();
}

function completeFocus(focus) {
  if (!state.focus || state.focus.id !== focus.id || state.focus.status !== 'running') return;
  const now = currentTime();
  state.sessions.push({
    id: focus.id,
    subject: focus.subject,
    task: focus.task || '专注学习',
    startedAt: focus.startedAt,
    endedAt: now,
    durationMin: 25,
    status: 'completed',
  });
  state.focus = { ...focus, status: 'completed', remainingMs: 0, completedAt: now };
  if (ui.sheet?.type === 'end-focus') closeSheet({ restoreFocus: false });
  saveState();
  if (ui.screen === 'focus') renderApp();
  else if (ui.screen === 'dashboard') renderApp({ preserveScroll: true });
  showToast('专注完成，已记下 1 个番茄');
}

function tick() {
  updateStatusClock();
  const focus = state.focus;
  if (focus && focus.status === 'running' && currentTime() >= focus.targetEndAt) {
    completeFocus(focus);
    return;
  }
  updateFocusDom();
}

function acceptFocusCompletion() {
  if (!state.focus || state.focus.status !== 'completed') return;
  state.focus = null;
  ui.focusDraft = null;
  ui.lastSuggestedTask = '';
  saveState();
  ui.screen = 'dashboard';
  renderApp({ focusSelector: '[data-autofocus]' });
}

function confirmEndFocus() {
  const focus = state.focus;
  if (!focus || !['running', 'paused'].includes(focus.status)) {
    closeSheet();
    return;
  }
  const remaining = getRemainingMs(focus);
  if (remaining <= 0) {
    completeFocus(focus);
    return;
  }
  const elapsed = Math.max(0, TOTAL_MS - remaining);
  const now = currentTime();
  state.sessions.push({
    id: focus.id,
    subject: focus.subject,
    task: focus.task || '专注学习',
    startedAt: focus.startedAt,
    endedAt: now,
    durationMin: Number((elapsed / 60000).toFixed(2)),
    elapsedSeconds: Math.round(elapsed / 1000),
    status: 'interrupted',
  });
  state.focus = null;
  ui.focusDraft = null;
  ui.lastSuggestedTask = '';
  saveState();
  closeSheet({ restoreFocus: false });
  ui.screen = 'dashboard';
  renderApp({ focusSelector: '[data-autofocus]' });
  showToast('已记为中断，不计入完整番茄与科目占比');
}

/* -------------------------------------------------------------------------- */
/* 生成：加载、成功、失败、取消与重试                                         */
/* -------------------------------------------------------------------------- */

class GenerationFailure extends Error {
  constructor(type, message = '') {
    super(message || type);
    this.type = type;
  }
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    let timer;
    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, Math.max(0, ms));
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function normalizeIncomingPlan(payload) {
  const plan = payload?.plan;
  if (!plan || !Array.isArray(plan.items) || plan.items.length === 0) throw new Error('invalid plan');
  const items = plan.items.map((item, index) => ({
    id: String(item.id || `item-${index + 1}`),
    subject: String(item.subject || ''),
    task: String(item.task || ''),
    pomodoros: Number(item.pomodoros),
    weekdays: Array.isArray(item.weekdays) ? item.weekdays.map(Number) : [],
    tag: String(item.tag || ''),
  }));
  if (items.some((item) => !item.subject || !item.task || !Number.isInteger(item.pomodoros) || item.pomodoros < 1)) throw new Error('invalid plan items');
  const total = Number(plan.totalPomodoros);
  const limit = Number(plan.limit);
  const currentTotal = Number(plan.currentTotal);
  if (!Number.isInteger(total) || !Number.isInteger(limit) || !Number.isInteger(currentTotal)) throw new Error('invalid plan totals');
  if (items.reduce((sum, item) => sum + item.pomodoros, 0) !== total) throw new Error('inconsistent plan total');
  return {
    id: String(payload.planId || makeId('plan')),
    status: 'draft',
    createdAt: payload.createdAt || new Date().toISOString(),
    diagnosis: String(plan.diagnosis || ''),
    items,
    totalPomodoros: total,
    limit,
    currentTotal,
    basis: Array.isArray(plan.basis) ? plan.basis.map((row) => ({ label: String(row.label || ''), text: String(row.text || '') })) : [],
    warnings: Array.isArray(plan.warnings) ? plan.warnings.map(String) : [],
    engine: payload.engine || plan.engine || 'local',
    model: payload.model || plan.model || null,
    fallbackReason: payload.fallbackReason || null,
    edited: false,
    editCount: 0,
  };
}

function createOfflinePlanResponse(pending) {
  const planner = globalThis.__SHIZHOU_PLANNER__;
  if (!planner) throw new GenerationFailure('network', '离线规划器未载入');
  const snapshot = planner.validateSnapshot(pending.snapshot);
  const plan = planner.createLocalPlan(snapshot);
  return {
    requestId: pending.requestId,
    planId: makeId('plan'),
    createdAt: new Date().toISOString(),
    engine: 'local',
    model: null,
    fallbackReason: null,
    plan: { ...plan, engine: 'local' },
  };
}

function updateGeneratingProgress(gen, elapsed) {
  if (ui.activeGeneration !== gen || ui.screen !== 'generating') return;
  // 草图 4A 呈现的是第三步进行中的状态：前两步完成，第三步在等待结果。
  const stage = 2;
  screenRoot.querySelectorAll('[data-stage-step]').forEach((el) => {
    const index = Number(el.dataset.stageStep);
    el.dataset.state = index < stage ? 'done' : index === stage ? 'active' : 'pending';
  });
  const hint = document.getElementById('gen-hint');
  if (hint) {
    const slow = elapsed >= 15000;
    hint.textContent = slow ? '网络有点慢，仍在为你整理，请再稍等片刻' : gen.hint;
    hint.classList.toggle('is-slow', slow);
  }
}

function cleanupGeneration(gen) {
  if (gen.progressTimer) clearInterval(gen.progressTimer);
  if (gen.timeoutTimer) clearTimeout(gen.timeoutTimer);
  gen.progressTimer = null;
  gen.timeoutTimer = null;
}

function finishGenerationSuccess(gen, payload) {
  cleanupGeneration(gen);
  let plan;
  try {
    plan = normalizeIncomingPlan(payload);
  } catch {
    finishGenerationFailure(gen, 'network');
    return;
  }
  ui.activeGeneration = null;
  state.draftPlan = plan;
  state.pendingRequest = null;
  ui.failure = null;
  ui.screen = 'result';
  ui.resultMode = 'draft';
  ui.evidenceOpen = false;
  saveState();
  renderApp({ focusSelector: '[data-autofocus]' });
  showToast(payload.cached ? '已恢复之前的生成结果' : '新计划已生成，可先微调再采纳');
}

function finishGenerationFailure(gen, type) {
  cleanupGeneration(gen);
  ui.activeGeneration = null;
  state.pendingRequest = gen.pending;
  ui.failure = type;
  ui.screen = 'failure';
  saveState();
  renderApp({ focusSelector: '[data-autofocus]' });
}

async function runGeneration(gen) {
  const startedAt = performance.now();
  const controller = gen.controller;
  const update = () => updateGeneratingProgress(gen, performance.now() - startedAt);
  gen.progressTimer = setInterval(update, 100);
  gen.timeoutTimer = setTimeout(() => {
    if (ui.activeGeneration === gen && !gen.cancelled) {
      gen.timedOut = true;
      controller.abort();
    }
  }, 40000);
  update();

  let payload = null;
  try {
    if (state.demo.failNext) {
      state.demo.failNext = false;
      saveState();
      await sleep(1050, controller.signal);
      throw new GenerationFailure('network');
    }
    if (state.demo.timeoutNext) {
      state.demo.timeoutNext = false;
      saveState();
      await sleep(1050, controller.signal);
      throw new GenerationFailure('timeout');
    }
    if (ui.meta.offline) {
      // 单文件离线版：规划器直接在当前手机的浏览器里运行，不发出任何网络请求。
      payload = createOfflinePlanResponse(gen.pending);
      if (!payload.plan.items.length) throw new GenerationFailure('network');
    } else {
      const response = await fetch('/api/plan/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gen.pending),
        signal: controller.signal,
      });
      if (!response.ok) {
        let message = '';
        try {
          message = (await response.json()).message || '';
        } catch {
          // 非 JSON 错误响应也按普通网络失败处理。
        }
        throw new GenerationFailure('network', message);
      }
      payload = await response.json();
      if (!payload?.plan || !Array.isArray(payload.plan.items) || !payload.plan.items.length) throw new GenerationFailure('network');
    }
    const wait = gen.minDisplayMs - (performance.now() - startedAt);
    if (wait > 0) await sleep(wait, controller.signal);
  } catch (error) {
    cleanupGeneration(gen);
    if (gen.cancelled || ui.activeGeneration !== gen) return;
    const type = gen.timedOut ? 'timeout' : error instanceof GenerationFailure ? error.type : error?.name === 'AbortError' ? 'timeout' : 'network';
    finishGenerationFailure(gen, type);
    return;
  }
  cleanupGeneration(gen);
  if (gen.cancelled || ui.activeGeneration !== gen) return;
  finishGenerationSuccess(gen, payload);
}

function startGeneration({ retry = false, returnScreen = null } = {}) {
  if (ui.activeGeneration) return;
  let pending;
  if (retry) {
    pending = state.pendingRequest;
    if (!pending) {
      showToast('这次请求已失效，请回到看板重新生成');
      return;
    }
  } else {
    const stats = getStats();
    if (stats.total < 1) {
      showToast('先完成或补录 1 个完整番茄，再生成计划');
      return;
    }
    const current = ui.screen === 'result' ? (ui.resultMode === 'accepted' ? 'result' : 'result') : 'dashboard';
    pending = {
      requestId: makeId('req'),
      snapshot: buildSnapshot(stats),
      createdAt: new Date().toISOString(),
      returnScreen: returnScreen || current,
    };
  }
  ui.genToken += 1;
  const gen = {
    token: ui.genToken,
    pending,
    controller: new AbortController(),
    cancelled: false,
    timedOut: false,
    returnScreen: pending.returnScreen || returnScreen || 'dashboard',
    hint: '预计 8-12 秒，请稍候',
    minDisplayMs: ui.meta.aiConfigured ? 2400 : 3000,
  };
  ui.activeGeneration = gen;
  ui.failure = null;
  ui.screen = 'generating';
  ui.evidenceOpen = false;
  if (ui.sheet) closeSheet({ restoreFocus: false });
  renderApp();
  runGeneration(gen);
}

function cancelGeneration() {
  const gen = ui.activeGeneration;
  if (!gen) return;
  gen.cancelled = true;
  cleanupGeneration(gen);
  gen.controller.abort();
  ui.activeGeneration = null;
  state.pendingRequest = null;
  let returnScreen = gen.returnScreen === 'result' && (state.draftPlan || state.acceptedPlan) ? 'result' : 'dashboard';
  ui.screen = returnScreen;
  ui.resultMode = state.draftPlan ? 'draft' : 'accepted';
  saveState();
  renderApp({ focusSelector: '[data-autofocus]' });
  showToast('已取消生成，本周数据与已有计划未受影响');
}

function discardFailure() {
  state.pendingRequest = null;
  ui.failure = null;
  saveState();
  ui.screen = 'dashboard';
  renderApp({ focusSelector: '[data-autofocus]' });
}

function renderGenerating() {
  const snapshot = ui.activeGeneration?.pending?.snapshot || state.pendingRequest?.snapshot;
  const total = snapshot?.total ?? getStats().total;
  const subjectCount = snapshot?.subjectCounts?.length ?? getStats().counts.length;
  const goalTitle = snapshot?.goal?.title ?? state.goal.title;
  const initialHint = ui.meta.aiConfigured ? '预计 8–12 秒，请稍候' : '预计 3–4 秒，请稍候';
  const steps = GEN_STEPS.map((label, index) => `
    <li class="gen-step" data-stage-step="${index}" data-state="${index === 0 ? 'active' : 'pending'}">
      <span class="step-mark">${icon('check', 13, 2.4)}</span><span>${label}</span>
    </li>`).join('');
  return `
    <div class="view generating-view">
      <div class="view-scroll generating-scroll">
        <div class="generating-top">
          <button type="button" class="nav-back" data-action="cancel-generation">${icon('arrow-left', 17, 1.9)}返回</button>
          <span class="generating-state">生成中…</span>
        </div>
        <div class="gen-orb" aria-hidden="true">
          <span class="orb-spark">${icon('sparkles', 23, 1.7)}</span>
          <span class="gen-dots"><i></i><i></i><i></i></span>
        </div>
        <h1 tabindex="-1" data-autofocus>AI 正在编排你的<br>下周计划</h1>
        <p class="gen-read">已读取 ${total} 个番茄 / ${subjectCount} 个科目 / 目标：${esc(goalTitle)}</p>
        <ol class="gen-steps" aria-label="生成步骤">${steps}</ol>
        <p class="gen-hint" id="gen-hint" aria-live="polite">${initialHint}</p>
        <button type="button" class="gen-cancel" data-action="cancel-generation">取消生成</button>
      </div>
    </div>`;
}

function renderFailure() {
  const timeout = ui.failure === 'timeout';
  const hasOld = Boolean(state.draftPlan || state.acceptedPlan);
  const title = timeout ? '生成超时，请稍后重试' : '生成失败，请检查网络后重试';
  const subtitle = `已保留本周数据${hasOld ? '与已有计划' : ''}，不扣生成次数。`;
  return `
    <div class="view failure-view">
      <div class="view-scroll failure-scroll">
        <div class="top-nav">
          <button type="button" class="nav-back" data-action="discard-failure">${icon('arrow-left', 17, 1.9)}返回</button>
          <span class="nav-context">生成失败</span>
        </div>
        <section class="failure-card" role="alert">
          <div class="failure-icon">${timeout ? icon('clock', 26, 1.9) : icon('wifiOff', 26, 1.8)}</div>
          <h1 tabindex="-1" data-autofocus>${title}</h1>
          <p>${subtitle}</p>
          <div class="failure-actions">
            <button type="button" class="btn btn-primary" data-action="retry-generation">${icon('refresh', 16, 1.9)}重试</button>
            <button type="button" class="btn btn-secondary" data-action="discard-failure">返回看板</button>
          </div>
        </section>
        <p class="failure-foot">重试会复用刚才的数据快照，不会重复记录或扣减次数。</p>
      </div>
    </div>`;
}

/* -------------------------------------------------------------------------- */
/* 下周计划与采纳                                                             */
/* -------------------------------------------------------------------------- */

function renderResult() {
  const readOnly = ui.resultMode === 'accepted' && state.acceptedPlan;
  const plan = readOnly ? state.acceptedPlan : (state.draftPlan || state.acceptedPlan);
  if (!plan) return renderDashboard();
  const acceptedMode = plan.status === 'accepted';
  const next = getNextWindow();
  const total = plan.totalPomodoros;
  const delta = deltaInfo(total, plan.currentTotal);
  const quotaWidth = Math.min(100, (total / plan.limit) * 100);
  const basisRows = plan.basis.map((row) => `<li><strong>${esc(row.label)}</strong><span>${esc(row.text)}</span></li>`).join('');
  const warnings = plan.warnings.length ? plan.warnings.map((warning) => `<p class="plan-warning">${icon('alert', 14, 1.8)}<span>${esc(warning)}</span></p>`).join('') : '';
  const items = plan.items.map((item, index) => {
    const tag = item.tag ? `<span class="tag ${item.tag === '保持' ? 'tag-keep' : 'tag-focus'}">${esc(item.tag)}</span>` : '';
    const countControl = acceptedMode
      ? `<div class="item-count" aria-label="${esc(item.subject)} ${item.pomodoros} 个番茄"><strong>${item.pomodoros}</strong><small>个</small></div>`
      : `<div class="stepper" role="group" aria-label="调整${esc(item.subject)}的番茄数量">
          <button type="button" class="step-btn" data-action="step-plan" data-step-id="${esc(item.id)}" data-dir="-1" aria-label="减少${esc(item.subject)} 1 个番茄" ${item.pomodoros <= 1 ? 'disabled' : ''}>${icon('minus', 13, 2.2)}</button>
          <output data-item-count="${esc(item.id)}" aria-live="polite">${item.pomodoros}<small>个</small></output>
          <button type="button" class="step-btn" data-action="step-plan" data-step-id="${esc(item.id)}" data-dir="1" aria-label="增加${esc(item.subject)} 1 个番茄" ${total >= plan.limit ? 'disabled' : ''}>${icon('plus', 13, 2.2)}</button>
        </div>`;
    return `
      <li class="plan-item" data-plan-item="${esc(item.id)}">
        <span class="item-index">${pad2(index + 1)}</span>
        <div class="item-body">
          <div class="item-title-row"><h3>${esc(item.subject)}<span class="slash"> / </span>${esc(item.task)}</h3>${tag}</div>
          <p class="item-days">${formatWeekdays(item.weekdays)}</p>
        </div>
        ${countControl}
      </li>`;
  }).join('');
  const actions = acceptedMode
    ? `<button type="button" class="btn btn-secondary" data-action="ask-regenerate">${icon('refresh', 16, 1.9)}重新生成</button>
       <button type="button" class="btn btn-primary" data-action="go-dashboard">回看板</button>`
    : `<button type="button" class="btn btn-secondary" data-action="ask-regenerate">${icon('refresh', 16, 1.9)}重新生成</button>
       <button type="button" class="btn btn-primary" data-action="accept-plan">${icon('check', 17, 2.1)}确认采纳</button>`;
  const editState = acceptedMode
    ? ''
    : `<p class="edit-state ${plan.edited ? 'is-edited' : ''}" data-edit-state>${plan.edited ? `已手动调整 ${plan.editCount} 处 · 草稿已自动保存` : '草稿已自动保存 · 可逐项 ±1 调整'}</p>`;
  return `
    <div class="view result-view">
      <div class="view-scroll result-scroll">
        <div class="top-nav">
          <button type="button" class="nav-back" data-action="result-back">${icon('arrow-left', 17, 1.9)}看板</button>
          <span class="nav-context">${acceptedMode ? '已采纳计划' : '草稿已保存'}</span>
        </div>
        <header class="result-heading">
          <div><p class="eyebrow">NEXT WEEK · YOUR PLAN</p><h1 tabindex="-1" data-autofocus>下周计划</h1></div>
          <div class="plan-meta"><span class="plan-date">${rangeLabel(next.start, next.end)}</span><span class="ai-stamp">AI</span></div>
        </header>
        <section class="diagnosis-card" aria-label="AI 学情诊断">
          <div class="diagnosis-head"><span class="ai-orb-sm">${icon('sparkles', 16, 1.8)}</span><h2>AI 学情诊断</h2><span class="engine-badge">${engineLabel(plan)}</span></div>
          <p class="diagnosis-text">${esc(plan.diagnosis)}</p>
          <button type="button" class="evidence-toggle" data-action="toggle-evidence" aria-expanded="${ui.evidenceOpen}" aria-controls="evidence-panel">查看诊断依据 ${icon('chevron-down', 14, 1.9)}</button>
          <div class="evidence-panel" id="evidence-panel" ${ui.evidenceOpen ? '' : 'hidden'}><ul>${basisRows}</ul></div>
        </section>
        <div class="plan-heading"><h2>下周行动计划</h2><span class="plan-count">共 <strong data-plan-total>${total}</strong> 个</span></div>
        ${warnings}
        <ol class="plan-list">${items}</ol>
        <div class="plan-totals">
          <div class="totals-main">合计 <strong data-summary-total>${total}</strong> 个番茄 <span class="meta-sep"></span> 约 <span data-plan-duration>${compactDuration(total * 25)}</span></div>
          <span class="delta-pill ${delta.down ? 'is-down' : ''}" data-plan-delta>${delta.text}</span>
        </div>
        <div class="quota-row">
          <span>安排上限 ${plan.limit} 个</span>
          <div class="quota-track"><span class="quota-fill ${total >= plan.limit ? 'is-limit' : ''}" data-quota-fill style="width:${quotaWidth.toFixed(1)}%"></span></div>
          <span data-quota-text>${total} / ${plan.limit}</span>
        </div>
        ${editState}
        <div class="plan-footnotes">${engineDisclaimer(plan)}<span>${acceptedMode ? '已写入待办；你的确认已保存在当前设备。' : '未采纳前只是草稿；确认后才写入待办，超出上限时无法继续增加。'}</span></div>
      </div>
      <div class="bottom-bar result-actions">${actions}</div>
    </div>`;
}

function updatePlanNumbers(changedItemId = null) {
  const plan = state.draftPlan;
  if (!plan || ui.screen !== 'result' || ui.resultMode === 'accepted') return;
  document.querySelectorAll('[data-plan-total], [data-summary-total]').forEach((el) => { el.textContent = String(plan.totalPomodoros); });
  const duration = document.querySelector('[data-plan-duration]');
  if (duration) duration.textContent = compactDuration(plan.totalPomodoros * 25);
  document.querySelectorAll('[data-item-count]').forEach((el) => {
    const item = plan.items.find((entry) => entry.id === el.dataset.itemCount);
    if (item) el.textContent = String(item.pomodoros);
  });
  document.querySelectorAll('[data-action="step-plan"], [data-action="sheet-step-plan"]').forEach((button) => {
    const item = plan.items.find((entry) => entry.id === button.dataset.stepId);
    if (!item) return;
    const dir = Number(button.dataset.dir);
    button.disabled = dir < 0 ? item.pomodoros <= 1 : plan.totalPomodoros >= plan.limit;
    button.title = dir > 0 && plan.totalPomodoros >= plan.limit ? `已达上限 ${plan.limit} 个番茄` : '';
  });
  const delta = deltaInfo(plan.totalPomodoros, plan.currentTotal);
  const deltaEl = document.querySelector('[data-plan-delta]');
  if (deltaEl) {
    deltaEl.textContent = delta.text;
  }
}

function stepPlan(itemId, direction) {
  const plan = state.draftPlan;
  if (!plan || ui.screen !== 'result' || ui.resultMode === 'accepted') return;
  const item = plan.items.find((entry) => entry.id === itemId);
  if (!item) return;
  const nextValue = item.pomodoros + direction;
  if (nextValue < 1) return;
  if (direction > 0 && plan.totalPomodoros >= plan.limit) return;
  item.pomodoros = nextValue;
  plan.totalPomodoros += direction;
  plan.edited = true;
  plan.editCount = (plan.editCount || 0) + 1;
  saveState();
  updatePlanNumbers(itemId);
}

function acceptPlan() {
  if (!state.draftPlan) return;
  const alreadyAccepted = state.acceptedPlan?.id === state.draftPlan.id;
  if (!alreadyAccepted) {
    state.acceptedPlan = {
      ...state.draftPlan,
      status: 'accepted',
      acceptedAt: new Date().toISOString(),
    };
  }
  state.draftPlan = null;
  ui.resultMode = 'accepted';
  ui.screen = 'adopted';
  saveState();
  renderApp({ focusSelector: '[data-autofocus]' });
}

function renderAdopted() {
  const plan = state.acceptedPlan;
  if (!plan) return renderDashboard();
  const next = getNextWindow();
  return `
    <div class="view adopted-view">
      <div class="view-scroll adopted-scroll">
        <div class="adopted-top">${brandMini()}<span class="adopted-top-note">${icon('lock', 12, 1.8)} 已保存在本机</span></div>
        <div class="adopted-art" aria-hidden="true">
          <span class="adopted-dot dot-a"></span><span class="adopted-dot dot-b"></span>
          <span class="adopted-spark spark-a">${icon('sparkles', 25, 1.7)}</span>
          <span class="adopted-spark spark-b">${icon('sparkles', 25, 1.7)}</span>
          <div class="adopted-ring"><span class="adopted-check">${icon('check', 32, 2.5)}</span></div>
        </div>
        <p class="eyebrow">PLAN ADOPTED</p>
        <h1 tabindex="-1" data-autofocus>已加入待办</h1>
        <p class="adopted-lead">下周的行动已经排好。<br>剩下的，就是按自己的节奏开始。</p>
        <section class="adopted-card" aria-label="已采纳计划摘要">
          <div class="adopted-card-top">
            <span class="adopted-stamp">${icon('check', 11, 2.3)} 已加入日程</span>
            <span class="adopted-date">${rangeLabel(next.start, next.end)}</span>
          </div>
          <p class="adopted-goal">${esc(state.goal.title)}<span>/</span>${esc(state.goal.target)}</p>
          <p class="adopted-sub">${esc(plan.diagnosis)}</p>
          <div class="adopted-stats">
            <div class="adopted-stat"><strong>${plan.items.length}<small>项</small></strong><span>下周行动</span></div>
            <div class="adopted-stat"><strong>${plan.totalPomodoros}<small>个</small></strong><span>计划番茄</span></div>
            <div class="adopted-stat"><strong>${compactDuration(plan.totalPomodoros * 25)}</strong><span>预计投入</span></div>
          </div>
        </section>
        <p class="adopted-footnote">${icon('shield', 13, 1.8)} 不会自动同步到外部日历 · 你可以在看板随时查看</p>
      </div>
      <div class="bottom-bar adopted-actions">
        <button type="button" class="btn btn-primary btn-block" data-action="adopted-view-plan">查看我的下周计划${icon('arrow-right', 17, 1.9)}</button>
        <button type="button" class="btn-text" data-action="go-dashboard">结束，回到看板</button>
      </div>
    </div>`;
}

/* -------------------------------------------------------------------------- */
/* 底部弹层：目标、补录、确认、演示工具                                       */
/* -------------------------------------------------------------------------- */

function sheetHeader(kicker, title, closeLabel = '关闭弹层') {
  return `
    <header class="sheet-head">
      <div><p class="sheet-kicker">${kicker}</p><h2 id="sheet-title">${title}</h2></div>
      <button type="button" class="sheet-close" data-action="close-sheet" aria-label="${closeLabel}">${icon('close', 17, 1.9)}</button>
    </header>`;
}

function renderSheet() {
  if (!ui.sheet) {
    sheetRoot.innerHTML = '';
    screenRoot.inert = false;
    return;
  }
  let body = '';
  const type = ui.sheet.type;
  if (type === 'goal') body = renderGoalSheet();
  else if (type === 'backfill') body = renderBackfillSheet();
  else if (type === 'edit-count') body = renderEditCountSheet();
  else if (type === 'diagnosis') body = renderDiagnosisSheet();
  else if (type === 'regenerate') body = renderRegenerateSheet();
  else if (type === 'end-focus') body = renderEndFocusSheet();
  else if (type === 'demo') body = renderDemoSheet();
  else if (type === 'stats') body = renderStatsSheet();
  sheetRoot.innerHTML = `
    <div class="sheet-layer">
      <button type="button" class="sheet-backdrop" data-action="close-sheet" aria-label="关闭弹层" tabindex="-1"></button>
      <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
        ${body}
      </section>
    </div>`;
  screenRoot.inert = true;
  requestAnimationFrame(() => {
    const target = sheetRoot.querySelector('[data-sheet-focus]') || sheetRoot.querySelector('.sheet-close');
    target?.focus({ preventScroll: true });
  });
}

function renderEditCountSheet() {
  const plan = state.draftPlan;
  const item = plan?.items.find((entry) => entry.id === ui.sheet?.data?.itemId);
  if (!plan || !item) return '';
  const minusDisabled = item.pomodoros <= 1;
  const plusDisabled = plan.totalPomodoros >= plan.limit;
  return `
    <div>
      ${sheetHeader('调整计划', '调整番茄数量')}
      <p class="sheet-desc">${esc(item.subject)} / ${esc(item.task)}。每次增加或减少 1 个番茄，每次仍为 25 分钟。</p>
      <div class="edit-count-box">
        <button type="button" class="step-btn" data-action="sheet-step-plan" data-step-id="${esc(item.id)}" data-dir="-1" aria-label="减少 1 个番茄" ${minusDisabled ? 'disabled' : ''}>−</button>
        <output aria-live="polite">${item.pomodoros}<small>个</small></output>
        <button type="button" class="step-btn" data-action="sheet-step-plan" data-step-id="${esc(item.id)}" data-dir="1" aria-label="增加 1 个番茄" ${plusDisabled ? 'disabled' : ''}>＋</button>
      </div>
      <p class="sheet-desc edit-count-note">计划合计 ${plan.totalPomodoros} / ${plan.limit} 个${plusDisabled ? '，已达本周期上限。' : '，调整会自动保存为草稿。'}</p>
      <div class="sheet-actions">
        <button type="button" class="primary-btn btn-block" data-action="close-sheet" data-sheet-focus>完成</button>
      </div>
    </div>`;
}

function renderDiagnosisSheet() {
  const plan = ui.resultMode === 'accepted' && state.acceptedPlan ? state.acceptedPlan : (state.draftPlan || state.acceptedPlan);
  if (!plan) return '';
  const basis = plan.basis.map((row) => `<li><strong>${esc(row.label)}</strong><span>${esc(row.text)}</span></li>`).join('');
  const warnings = plan.warnings.map((warning) => `<p class="sheet-warning">${esc(warning)}</p>`).join('');
  return `
    <div>
      ${sheetHeader('AI 学情诊断', '诊断依据')}
      <p class="diagnosis-sheet-quote">${esc(plan.diagnosis)}</p>
      ${warnings}
      <ul class="evidence-list">${basis}</ul>
      <p class="sheet-desc sheet-engine-note">${esc(engineFootnote(plan))}</p>
      <div class="sheet-actions">
        <button type="button" class="primary-btn btn-block" data-action="close-sheet" data-sheet-focus>知道了</button>
      </div>
    </div>`;
}

function renderStatsSheet() {
  const counts = normalizeStatsCounts(ui.sheet.data.counts);
  ui.sheet.data.counts = counts;
  const total = SUBJECT_NAMES.reduce((sum, name) => sum + counts[name], 0);
  const totalMinutes = total * 25;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const percentages = integerPercents(SUBJECT_NAMES.map((name) => ({ name, count: counts[name] })), total);
  const rows = SUBJECT_NAMES.map((subject) => {
    const count = counts[subject];
    const percent = percentages.get(subject) || 0;
    return `
      <div class="stats-edit-row" data-stat-row="${esc(subject)}">
        <div class="stats-edit-name"><strong>${esc(subject)}</strong><span data-stat-percent="${esc(subject)}">${percent}%</span></div>
        <div class="stats-count-stepper">
          <button type="button" data-action="stats-count-step" data-subject="${esc(subject)}" data-dir="-1" aria-label="减少${esc(subject)} 1 个番茄" ${count <= 0 ? 'disabled' : ''}>−</button>
          <input type="number" inputmode="numeric" pattern="[0-9]*" min="0" max="${MAX_STATS_POMODOROS}" step="1" data-stat-subject="${esc(subject)}" value="${count}" aria-label="${esc(subject)}番茄个数">
          <button type="button" data-action="stats-count-step" data-subject="${esc(subject)}" data-dir="1" aria-label="增加${esc(subject)} 1 个番茄" ${total >= MAX_STATS_POMODOROS ? 'disabled' : ''}>＋</button>
        </div>
      </div>`;
  }).join('');
  return `
    <form id="stats-form" novalidate>
      ${sheetHeader('WEEKLY DATA', '修改本周学情')}
      <p class="sheet-desc">直接修改本周学习时长，或调整各科番茄数量。保存后，看板的总时长、完整番茄数、科目占比与下一次规划依据都会同步更新。</p>
      <section class="stats-total-editor" aria-label="修改本周学习总时长">
        <label class="form-label" for="stats-hours">本周学习总时长</label>
        <div class="stats-time-row">
          <input type="number" inputmode="numeric" min="0" max="83" step="1" id="stats-hours" value="${hours}" aria-label="学习时长的小时数">
          <span>小时</span>
          <input type="number" inputmode="numeric" min="0" max="59" step="1" id="stats-minutes" value="${minutes}" aria-label="学习时长的分钟数">
          <span>分钟</span>
        </div>
        <div class="stats-time-quick">
          <button type="button" class="stats-step-btn" data-action="stats-time-step" data-dir="-1" aria-label="总时长减少 25 分钟" ${total <= 0 ? 'disabled' : ''}>− 25 分钟</button>
          <button type="button" class="stats-step-btn" data-action="stats-time-step" data-dir="1" aria-label="总时长增加 25 分钟" ${total >= MAX_STATS_POMODOROS ? 'disabled' : ''}>＋ 25 分钟</button>
          <span class="stats-total-count">共 <strong data-stats-total>${total}</strong> 个完整番茄</span>
        </div>
        <p class="form-hint">1 个完整番茄 = 25 分钟。总分钟数须为 25 的整数倍；用 ± 按钮会自动按 25 分钟调整。</p>
      </section>
      <div class="stats-edit-head"><span>各科目番茄钟</span><span>个数 / 当前占比</span></div>
      <div class="stats-edit-list">${rows}</div>
      <p class="stats-edit-summary">合计 <strong data-stats-total>${total}</strong> 个番茄 · <span data-stats-duration>${hours} 小时 ${pad2(minutes)} 分钟</span></p>
      <p class="form-error" role="alert"></p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-secondary" data-action="close-sheet">取消</button>
        <button type="submit" class="btn btn-primary">保存修改</button>
      </div>
    </form>`;
}

function updateStatsEditorDom() {
  if (ui.sheet?.type !== 'stats') return;
  const counts = normalizeStatsCounts(ui.sheet.data.counts);
  ui.sheet.data.counts = counts;
  const total = SUBJECT_NAMES.reduce((sum, name) => sum + counts[name], 0);
  const totalMinutes = total * 25;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const percentages = integerPercents(SUBJECT_NAMES.map((name) => ({ name, count: counts[name] })), total);
  document.querySelectorAll('[data-stat-percent]').forEach((el) => {
    el.textContent = `${percentages.get(el.dataset.statPercent) || 0}%`;
  });
  document.querySelectorAll('[data-stats-total]').forEach((el) => { el.textContent = String(total); });
  const duration = document.querySelector('[data-stats-duration]');
  if (duration) duration.textContent = `${hours} 小时 ${pad2(minutes)} 分钟`;
  const hoursInput = document.getElementById('stats-hours');
  const minutesInput = document.getElementById('stats-minutes');
  if (hoursInput) hoursInput.value = String(hours);
  if (minutesInput) minutesInput.value = String(minutes);
  document.querySelectorAll('[data-action="stats-time-step"]').forEach((button) => {
    const dir = Number(button.dataset.dir);
    button.disabled = dir < 0 ? total <= 0 : total >= MAX_STATS_POMODOROS;
  });
  document.querySelectorAll('[data-action="stats-count-step"]').forEach((button) => {
    const subject = button.dataset.subject;
    const dir = Number(button.dataset.dir);
    const count = counts[subject] || 0;
    button.disabled = dir < 0 ? count <= 0 : total >= MAX_STATS_POMODOROS || count >= MAX_STATS_POMODOROS;
  });
}

function applyStatsTimeInputsFromDom() {
  if (ui.sheet?.type !== 'stats') return;
  const form = document.getElementById('stats-form');
  const hoursInput = document.getElementById('stats-hours');
  const minutesInput = document.getElementById('stats-minutes');
  if (!form || !hoursInput || !minutesInput) return;
  const hours = Number(hoursInput.value);
  const minutes = Number(minutesInput.value);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 83 || minutes < 0 || minutes > 59) {
    setFormError(form, '请输入有效时长：小时 0–83、分钟 0–59。', 'stats-hours');
    return;
  }
  const totalMinutes = hours * 60 + minutes;
  if (totalMinutes % 25 !== 0) {
    setFormError(form, '总分钟数须为 25 的整数倍（例如 11 小时 40 分钟 = 700 分钟）。', 'stats-minutes');
    return;
  }
  const total = totalMinutes / 25;
  if (total > MAX_STATS_POMODOROS) {
    setFormError(form, `本周完整番茄最多支持 ${MAX_STATS_POMODOROS} 个，请缩短时长。`, 'stats-hours');
    return;
  }
  ui.sheet.data.counts = allocateStatsCounts(ui.sheet.data.counts, total);
  renderSheet();
}

function renderGoalSheet() {
  const data = ui.sheet.data;
  return `
    <form id="goal-form" novalidate>
      ${sheetHeader('YOUR NORTH STAR', '调整本周目标')}
      <p class="sheet-desc">目标会与本周真实投入一起作为规划依据，帮助引擎决定先补哪块短板、保留哪些优势。</p>
      <div class="form-field">
        <label for="goal-title">目标名称</label>
        <input type="text" class="text-input" id="goal-title" name="goalTitle" maxlength="18" autocomplete="off" value="${esc(data.title)}" placeholder="例如：12 月冲刺" data-sheet-focus>
      </div>
      <div class="form-field">
        <label for="goal-target">目标分数 / 描述</label>
        <input type="text" class="text-input" id="goal-target" name="goalTarget" maxlength="20" autocomplete="off" value="${esc(data.target)}" placeholder="例如：目标分 380+">
      </div>
      <p class="form-error" role="alert"></p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-secondary" data-action="close-sheet">取消</button>
        <button type="submit" class="btn btn-primary">保存目标</button>
      </div>
    </form>`;
}

function backfillDateOptions() {
  const stats = getStats();
  const options = [];
  for (let timestamp = stats.window.start; timestamp <= stats.window.end; timestamp = addDays(timestamp, 1)) {
    options.push({ key: dateKey(timestamp), label: `${shortDate(timestamp)} · ${relativeDayLabel(timestamp)}` });
  }
  return options;
}

function renderBackfillSheet() {
  const data = ui.sheet.data;
  const pills = SUBJECT_NAMES.map((subject) => {
    const meta = subjectMeta(subject);
    return `<button type="button" class="subject-pill" style="--subject-color:${meta.color}" data-action="choose-fill-subject" data-subject="${esc(subject)}" aria-pressed="${data.subject === subject}"><i class="subject-dot"></i>${esc(subject)}</button>`;
  }).join('');
  const dateOptions = backfillDateOptions();
  if (!dateOptions.some((option) => option.key === data.date)) data.date = dateOptions[dateOptions.length - 1].key;
  const options = dateOptions.map((option) => `<option value="${option.key}" ${data.date === option.key ? 'selected' : ''}>${option.label}</option>`).join('');
  return `
    <form id="backfill-form" novalidate>
      ${sheetHeader('QUICK BACKFILL', '手动补录学习记录')}
      <p class="sheet-desc">漏记的番茄可以补在这里。只计完整的 25 分钟番茄，补录后会进入本周看板和下一次计划的数据依据。</p>
      <fieldset class="subject-fieldset">
        <legend class="field-caption">科目 <small>必填</small></legend>
        <div class="subject-pills">${pills}</div>
      </fieldset>
      <div class="form-field">
        <label for="fill-task">具体任务（选填）</label>
        <input type="text" class="text-input" id="fill-task" name="fillTask" maxlength="30" autocomplete="off" value="${esc(data.task)}" placeholder="例如：真题错题复盘" data-sheet-focus>
      </div>
      <div class="form-row">
        <div class="form-field">
          <label for="fill-date">学习日期</label>
          <div class="select-wrap"><select class="select-input" id="fill-date" name="fillDate">${options}</select>${icon('chevron-down', 15, 1.9)}</div>
        </div>
        <div>
          <span class="form-label" id="fill-count-label">补录个数</span>
          <div class="fill-count-row">
            <div class="stepper is-large" role="group" aria-labelledby="fill-count-label">
              <button type="button" class="step-btn" data-action="fill-step" data-dir="-1" aria-label="减少补录个数" ${data.count <= 1 ? 'disabled' : ''}>${icon('minus', 15, 2.2)}</button>
              <output aria-live="polite">${data.count}<small>个</small></output>
              <button type="button" class="step-btn" data-action="fill-step" data-dir="1" aria-label="增加补录个数" ${data.count >= 8 ? 'disabled' : ''}>${icon('plus', 15, 2.2)}</button>
            </div>
          </div>
        </div>
      </div>
      <p class="form-error" role="alert"></p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-secondary" data-action="close-sheet">取消</button>
        <button type="submit" class="btn btn-primary">${icon('plus', 16, 2)}补录 ${data.count} 个番茄</button>
      </div>
    </form>`;
}

function renderRegenerateSheet() {
  const draft = state.draftPlan;
  const edited = Boolean(draft?.edited);
  const fromAccepted = !draft && Boolean(state.acceptedPlan);
  const note = edited
    ? `你已经手动调整了 <strong>${draft.editCount}</strong> 处番茄数量。重新生成成功后会覆盖这份草稿，这些调整将丢失。`
    : fromAccepted
      ? '会按最新的本周数据与目标生成一版新草稿。新方案确认前，当前已采纳的计划会一直保留。'
      : '会按最新的本周数据与目标生成一版新方案，并替换当前草稿。当前草稿没有手动调整。';
  return `
    <div>
      ${sheetHeader('GENERATE AGAIN', '重新生成下周计划？')}
      <div class="confirm-note ${edited ? '' : 'is-neutral'}">${icon(edited ? 'edit' : 'refresh', 17, 1.8)}<span>${note}</span></div>
      <p class="sheet-desc" style="margin-top:12px;margin-bottom:0">如果生成失败，本周数据与原计划都不会丢失。重新生成会复用同一份最新数据快照。</p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-secondary" data-action="close-sheet" data-sheet-focus>先不生成</button>
        <button type="button" class="btn btn-primary" data-action="confirm-regenerate">确认重新生成</button>
      </div>
    </div>`;
}

function renderEndFocusSheet() {
  const focus = state.focus;
  if (!focus) return '';
  const remaining = getRemainingMs(focus);
  const elapsed = Math.max(0, TOTAL_MS - remaining);
  const elapsedLabel = elapsed < 60000 ? '不到 1 分钟' : `${Math.floor(elapsed / 60000)} 分钟`;
  const remainLabel = Math.max(1, Math.ceil(remaining / 60000));
  return `
    <div>
      ${sheetHeader('END EARLY', '要提前结束这一轮吗？')}
      <div class="confirm-note">${icon('alert', 18, 1.8)}<span>你已经专注了 ${elapsedLabel}，距离完成还差约 ${remainLabel} 分钟。提前结束会记为「中断」，<strong>不计入完整番茄和科目占比</strong>。</span></div>
      <p class="sheet-desc" style="margin-top:12px;margin-bottom:0">这一轮：${esc(focus.subject)} / ${esc(focus.task || '专注学习')}。中断记录只用于保留真实投入，不会影响 AI 计划的总量计算。</p>
      <div class="sheet-actions">
        <button type="button" class="btn btn-secondary" data-action="close-sheet" data-sheet-focus>继续专注</button>
        <button type="button" class="btn btn-primary" data-action="confirm-end-focus">结束并记为中断</button>
      </div>
    </div>`;
}

function renderDemoSheet() {
  const stats = getStats();
  const hasData = stats.total > 0;
  const focus = state.focus && ['running', 'paused'].includes(state.focus.status) ? state.focus : null;
  const failArmed = state.demo.failNext;
  const timeoutArmed = state.demo.timeoutNext;
  const metaText = ui.meta.aiConfigured
    ? `已连接 DeepSeek（${ui.meta.model || 'deepseek-chat'}）· 校验失败自动降级`
    : '离线规则引擎 · 无需联网与 API Key';
  return `
    <div>
      ${sheetHeader('PROTOTYPE CONTROLS', '原型演示工具')}
      <div class="demo-status ${ui.meta.aiConfigured ? '' : 'is-local'}"><span class="status-pip"></span><span>${esc(metaText)}</span></div>
      <div class="demo-section-title">计划生成</div>
      <div class="demo-list">
        <button type="button" class="demo-item ${failArmed ? 'is-armed' : ''}" data-action="demo-fail" ${hasData ? '' : 'disabled'}>
          <span class="demo-item-icon">${icon('wifiOff', 17, 1.8)}</span>
          <span class="demo-item-copy"><strong>${failArmed ? '已设置：下次生成模拟失败' : '模拟下次生成失败'}</strong><span>${failArmed ? '再次点击可取消 · 只生效一次' : '进入失败页，检查重试与数据保留'}</span></span>
          ${icon('chevron-right', 15, 1.9)}
        </button>
        <button type="button" class="demo-item ${timeoutArmed ? 'is-armed' : ''}" data-action="demo-timeout" ${hasData ? '' : 'disabled'}>
          <span class="demo-item-icon">${icon('clock', 17, 1.8)}</span>
          <span class="demo-item-copy"><strong>${timeoutArmed ? '已设置：下次生成模拟超时' : '模拟下次生成超时'}</strong><span>${timeoutArmed ? '再次点击可取消 · 只生效一次' : '进入超时失败页，可重试同一请求'}</span></span>
          ${icon('chevron-right', 15, 1.9)}
        </button>
      </div>
      <div class="demo-section-title">数据与计时</div>
      <div class="demo-list">
        <button type="button" class="demo-item is-warm" data-action="demo-fast-forward" ${focus ? '' : 'disabled'}>
          <span class="demo-item-icon">${icon('zap', 17, 1.8)}</span>
          <span class="demo-item-copy"><strong>快进当前番茄至完成</strong><span>${focus ? `${esc(focus.subject)} · ${esc(focus.task)} · 点击后约 1 秒完成` : '先在专注页开始一轮计时，再回来使用'}</span></span>
          ${icon('chevron-right', 15, 1.9)}
        </button>
        <button type="button" class="demo-item is-warm" data-action="demo-clear">
          <span class="demo-item-icon">${icon('erase', 17, 1.8)}</span>
          <span class="demo-item-copy"><strong>清空本周记录 · 体验空态</strong><span>同时清除草稿与已采纳计划，保留当前目标</span></span>
          ${icon('chevron-right', 15, 1.9)}
        </button>
        <button type="button" class="demo-item is-safe" data-action="demo-seed">
          <span class="demo-item-icon">${icon('history', 17, 1.8)}</span>
          <span class="demo-item-copy"><strong>恢复 28 个番茄的示例数据</strong><span>重置目标与计划，看板回到 11h 40m / 连续 5 天</span></span>
          ${icon('chevron-right', 15, 1.9)}
        </button>
      </div>
      <p class="demo-note">演示操作只影响当前浏览器，不会上传任何数据。示例日期以首次恢复当天为锚点，向后滚动 7 天；计划结果不会自动同步到外部日历。</p>
      <div class="sheet-actions"><button type="button" class="btn btn-secondary btn-block" data-action="close-sheet">收起演示工具</button></div>
    </div>`;
}

function openSheet(sheet) {
  ui.sheet = sheet;
  ui.lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  renderSheet();
}

function closeSheet({ restoreFocus = true } = {}) {
  if (!ui.sheet) return;
  ui.sheet = null;
  sheetRoot.innerHTML = '';
  screenRoot.inert = false;
  if (restoreFocus && ui.lastFocused?.isConnected) ui.lastFocused.focus({ preventScroll: true });
  ui.lastFocused = null;
}

function syncBackfillDraftFromDom() {
  if (ui.sheet?.type !== 'backfill') return;
  const form = sheetRoot.querySelector('#backfill-form');
  if (!form) return;
  const task = form.querySelector('#fill-task');
  const date = form.querySelector('#fill-date');
  if (task) ui.sheet.data.task = task.value;
  if (date) ui.sheet.data.date = date.value;
}

/* -------------------------------------------------------------------------- */
/* 草图还原渲染：黑白线框、375×812、与六张界面逐项对齐                         */
/* -------------------------------------------------------------------------- */

function normalizeStatsCounts(source) {
  return Object.fromEntries(SUBJECT_NAMES.map((name) => {
    const raw = Number(source?.[name]);
    const value = Number.isFinite(raw) ? Math.trunc(raw) : 0;
    return [name, Math.max(0, Math.min(MAX_STATS_POMODOROS, value))];
  }));
}

/**
 * 修改总番茄数时按现有科目结构等比重分配（最大余数法）。
 * 从空数据增加时先按四科均匀分配；某一科为 0 时保持为 0，不凭空添加。
 */
function allocateStatsCounts(source, targetTotal) {
  const current = normalizeStatsCounts(source);
  const currentTotal = SUBJECT_NAMES.reduce((sum, name) => sum + current[name], 0);
  const target = Math.max(0, Math.min(MAX_STATS_POMODOROS, Math.trunc(targetTotal)));
  if (target === 0) return normalizeStatsCounts({});
  const equalStart = currentTotal === 0;
  const weights = SUBJECT_NAMES.map((name) => (equalStart ? 1 : current[name]));
  const weightSum = weights.reduce((sum, value) => sum + value, 0);
  const rows = SUBJECT_NAMES.map((name, index) => {
    const raw = (target * weights[index]) / weightSum;
    return { name, raw, count: Math.floor(raw + 1e-9), index };
  });
  let assigned = rows.reduce((sum, row) => sum + row.count, 0);
  if (assigned < target) {
    const order = [...rows].sort((a, b) => (b.raw - b.count) - (a.raw - a.count) || a.index - b.index);
    let cursor = 0;
    while (assigned < target) {
      const row = order[cursor % order.length];
      row.count += 1;
      assigned += 1;
      cursor += 1;
    }
  }
  return Object.fromEntries(rows.map((row) => [row.name, row.count]));
}

/**
 * 把用户修改后的各科番茄数量写回本周学习记录。
 * 保留中断记录和本周之外的数据；各科合计 ×25 分钟就是新的本周学习时长。
 */
function applyWeeklyStatsCounts(nextCounts) {
  const counts = normalizeStatsCounts(nextCounts);
  const now = currentTime();
  const windowRange = getCurrentWindow(now);
  const endExclusive = addDays(windowRange.end, 1);
  const isThisWeekCompleted = (session) => session.status === 'completed'
    && session.endedAt >= windowRange.start && session.endedAt < endExclusive;
  const oldCompleted = state.sessions.filter(isThisWeekCompleted);
  const activeDays = [...new Set(oldCompleted.map((session) => dateKey(session.endedAt)))]
    .map(parseDateKey)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const otherSessions = state.sessions.filter((session) => !isThisWeekCompleted(session));
  const total = SUBJECT_NAMES.reduce((sum, name) => sum + counts[name], 0);
  const rebuilt = [];
  if (total > 0) {
    if (activeDays.length === 0) activeDays.push(startOfDay(now));
    const sequence = smoothSubjectSequence(counts);
    const occurrence = Object.fromEntries(SUBJECT_NAMES.map((name) => [name, 0]));
    sequence.forEach((subject, index) => {
      const day = activeDays[index % activeDays.length];
      const tasks = SEED_TASKS[subject];
      const task = tasks[occurrence[subject] % tasks.length];
      occurrence[subject] += 1;
      const endedAt = day + 20 * 60 * 60 * 1000;
      rebuilt.push({
        id: makeId('edited'),
        subject,
        task,
        startedAt: endedAt - TOTAL_MS,
        endedAt,
        durationMin: 25,
        status: 'completed',
        edited: true,
      });
    });
  }
  state.sessions = [...otherSessions, ...rebuilt];
  if (total === 0) state.previousTotal = 0;
  state.draftPlan = null;
  state.pendingRequest = null;
}

function openStatsEditor() {
  const counts = normalizeStatsCounts({});
  for (const row of getStats().counts) {
    if (SUBJECT_NAMES.includes(row.name)) counts[row.name] = row.count;
  }
  openSheet({ type: 'stats', data: { counts } });
}

function renderDashboardWire() {
  const stats = getStats();
  const total = stats.total;
  const totalMinutes = total * 25;
  const activeFocus = state.focus && ['running', 'paused'].includes(state.focus.status) ? state.focus : null;

  let shareBody;
  if (total === 0) {
    shareBody = `
      <div class="empty-state">
        <div class="empty-ring" aria-hidden="true">0</div>
        <p class="empty-title">本周还没有番茄钟记录</p>
        <p class="empty-desc">完成 1 个番茄后，这里会出现科目占比</p>
      </div>`;
  } else {
    const maxCount = Math.max(...stats.counts.map((row) => row.count), 1);
    const rows = stats.counts.map((row) => {
      const percent = stats.percentages.get(row.name) || 0;
      const width = (row.count / maxCount) * 100;
      return `
        <div class="share-row">
          <span class="share-subject">${esc(row.name)}</span>
          <span class="share-bar-slot" role="img" aria-label="${esc(row.name)} ${row.count} 个，占 ${percent}%"><span class="share-bar" style="width:${width.toFixed(2)}%"></span></span>
          <span class="share-percent">${percent}%</span>
          <span class="share-count">${row.count} 个</span>
        </div>`;
    }).join('');
    shareBody = `
      <div class="share-list">${rows}</div>
      <div class="share-rule"></div>
      <p class="share-total">合计 ${total} 个</p>`;
  }

  let focusCard = '';
  if (total > 0) {
    if (activeFocus) {
      const paused = activeFocus.status === 'paused';
      focusCard = `
        <button type="button" class="focus-card is-active" data-action="open-focus" aria-label="${paused ? '继续专注' : '查看专注'}：${esc(activeFocus.subject)}">
          <span class="focus-card-title">${paused ? '继续专注' : '专注进行中'}</span>
          <span class="focus-card-main"><strong data-focus-time>${formatClock(getRemainingMs(activeFocus))}</strong><span class="focus-card-start">${paused ? '继续' : '查看'} &gt;</span></span>
          <span class="focus-card-last">${paused ? '已暂停：' : '进行中：'}${esc(activeFocus.subject)} / ${esc(activeFocus.task || '专注学习')}</span>
        </button>`;
    } else {
      const last = stats.last;
      const lastLine = last ? `上次：${last.subject} / ${last.task || '专注学习'}` : '上次：还没有专注记录';
      focusCard = `
        <button type="button" class="focus-card" data-action="open-focus" aria-label="开始专注，固定 25 分钟。${esc(lastLine)}">
          <span class="focus-card-title">开始专注</span>
          <span class="focus-card-main"><strong>25:00</strong><span class="focus-card-start">开始 &gt;</span></span>
          <span class="focus-card-last">${esc(lastLine)}</span>
        </button>`;
    }
  }

  let trend = '';
  if (total === 0) {
    trend = '0 个番茄';
  } else if (stats.trend !== null) {
    trend = `较上周 ${stats.trend > 0 ? '+' : ''}${stats.trend}%`;
  }
  const subline = total > 0
    ? `${total} 个完整番茄 / ${stats.streak > 0 ? `连续 ${stats.streak} 天有记录` : '本周已有记录'}`
    : '';
  const cta = total > 0
    ? `<button type="button" class="primary-btn dash-generate" data-action="generate">生成下周计划</button>
       <p class="dash-hint">预计 8-12 秒 / 结合目标与数据生成</p>`
    : `<button type="button" class="primary-btn dash-first" data-action="open-focus">去开始第一个番茄钟</button>
       <button type="button" class="manual-link" data-action="open-backfill">已有学习记录？手动补录 &gt;</button>`;

  return `
    <div class="view dashboard-view ${total === 0 ? 'is-empty' : ''}">
      <div class="view-scroll dashboard-scroll">
        <header class="dash-header">
          <h1 tabindex="-1" data-autofocus>学情看板</h1>
          <button type="button" class="ai-entry" data-action="open-ai" aria-label="打开拾周 AI 学伴">AI 学伴</button>
          <div class="dash-week" aria-label="本周 ${rangeLabel(stats.window.start, stats.window.end)}">本周 ${rangeLabel(stats.window.start, stats.window.end)}${icon('chevron-down', 14, 1.8)}</div>
        </header>
        <section class="total-block" role="button" tabindex="0" data-action="edit-stats" title="点击修改本周学习数据" aria-label="修改本周学习数据，当前总时长 ${spacedDuration(totalMinutes)}">
          <p class="total-label">本周学习总时长</p>
          <div class="total-line"><strong class="total-number">${spacedDuration(totalMinutes)}</strong><span class="total-side">${trend}</span></div>
          ${subline ? `<p class="total-sub">${subline}</p>` : ''}
        </section>
        <section class="share-card ${total === 0 ? 'is-empty' : ''}" role="button" tabindex="0" data-action="edit-stats" title="点击修改各科目番茄数量与占比" aria-label="修改各科目番茄数量，当前${total === 0 ? '暂无记录' : `共 ${total} 个番茄`}">
          <h2>各科目番茄钟占比</h2>
          ${shareBody}
        </section>
        <button type="button" class="goal-row" data-action="edit-goal" aria-label="本周目标：${esc(state.goal.title)}，${esc(state.goal.target)}，点击调整">
          <span class="goal-label">本周目标</span>
          <span class="goal-text">${esc(state.goal.title)} / ${esc(state.goal.target)}</span>
          ${icon('chevron-right', 17, 1.6)}
        </button>
        ${focusCard}
        ${cta}
      </div>
    </div>`;
}

function focusTopLine(leftAction, leftLabel, rightLabel) {
  return `
    <div class="top-line">
      <button type="button" class="top-back" data-action="${leftAction}"><span class="back-chevron" aria-hidden="true"></span>${leftLabel}</button>
      <span class="top-state">${rightLabel}</span>
    </div>`;
}

function renderFocusPrepWire() {
  const draft = ensureFocusDraft();
  const pills = SUBJECT_NAMES.map((subject) => {
    const selected = draft.subject === subject;
    return `<button type="button" class="subject-pill" data-action="choose-focus-subject" data-subject="${esc(subject)}" aria-pressed="${selected}">${esc(subject)}</button>`;
  }).join('');
  return `
    <div class="view focus-view focus-prep-view">
      <div class="view-scroll focus-scroll">
        ${focusTopLine('go-dashboard', '返回', '专注')}
        <h1 class="focus-heading" tabindex="-1" data-autofocus>开始专注</h1>
        <p class="focus-lead">固定 25 分钟，完成即记 1 个完整番茄。</p>
        <div class="timer-face is-idle" role="timer" aria-label="番茄钟，25 分钟">
          ${timerSvg(1)}
          <div class="timer-center"><span class="timer-kicker">一个番茄</span><strong>25:00</strong><span class="timer-unit">分钟</span></div>
        </div>
        <div class="focus-form">
          <fieldset class="subject-fieldset">
            <legend class="field-caption">选择科目 <small>必填</small></legend>
            <div class="subject-pills">${pills}</div>
          </fieldset>
          <div class="field-block">
            <label class="field-caption" for="focus-task">具体任务 <small>选填 · 最多 30 字</small></label>
            <input type="text" class="text-input" id="focus-task" name="focusTask" maxlength="30" autocomplete="off" placeholder="例如：真题错题复盘" value="${esc(draft.task)}">
          </div>
        </div>
        <p class="focus-tip">计时按真实时间校准，返回看板不会中断。</p>
      </div>
      <div class="focus-bottom">
        <button type="button" class="primary-btn btn-block" data-action="start-focus">开始专注</button>
      </div>
    </div>`;
}

function renderFocusActiveWire(focus) {
  const paused = focus.status === 'paused';
  const remaining = getRemainingMs(focus);
  const fraction = remaining / TOTAL_MS;
  return `
    <div class="view focus-view focus-active-view">
      <div class="view-scroll focus-scroll">
        ${focusTopLine('minimize-focus', '返回', paused ? '已暂停' : '专注中')}
        <p class="focus-lead focus-lead-centered">${paused ? '暂时停一下，准备好再继续。' : '此刻，只做这一件事。'}</p>
        <div class="timer-face is-active ${paused ? 'is-paused' : ''}" role="timer" aria-label="剩余专注时间">
          ${timerSvg(fraction)}
          <div class="timer-center"><span class="timer-kicker">剩余时间</span><strong data-focus-time>${formatClock(remaining)}</strong><span class="timer-unit">${paused ? '已暂停' : '保持专注'}</span></div>
        </div>
        <div class="focus-session">
          <span class="subject-badge">${esc(focus.subject)}</span>
          <h2>${esc(focus.task || '专注学习')}</h2>
          <p>完成即记 1 个完整番茄 · 随时可以暂停</p>
        </div>
        <p class="focus-tip">${paused ? '已暂停，不会消耗专注时间。' : '离开页面也不会停表，回来按真实时间继续。'}</p>
      </div>
      <div class="focus-bottom focus-bottom-active">
        <button type="button" class="primary-btn btn-block" data-action="toggle-focus">${paused ? '继续专注' : '暂停'}</button>
        <button type="button" class="text-btn" data-action="ask-end-focus">结束这一轮</button>
      </div>
    </div>`;
}

function renderFocusDoneWire(focus) {
  return `
    <div class="view focus-view focus-done-view">
      <div class="view-scroll focus-scroll">
        <h1 class="focus-heading focus-done-heading" tabindex="-1" data-autofocus>专注完成</h1>
        <div class="done-circle" aria-hidden="true">${icon('check', 40, 1.8)}</div>
        <p class="focus-done-plus">+1 个完整番茄</p>
        <p class="focus-done-desc">${esc(focus.subject)} / ${esc(focus.task || '专注学习')}<br>已计入本周看板与下一次规划</p>
      </div>
      <div class="focus-bottom">
        <button type="button" class="primary-btn btn-block" data-action="accept-focus">完成</button>
      </div>
    </div>`;
}

function renderFocusWire() {
  if (state.focus && ['running', 'paused'].includes(state.focus.status)) return renderFocusActiveWire(state.focus);
  if (state.focus && state.focus.status === 'completed') return renderFocusDoneWire(state.focus);
  return renderFocusPrepWire();
}

function renderGeneratingWire() {
  const snapshot = ui.activeGeneration?.pending?.snapshot || state.pendingRequest?.snapshot;
  const total = snapshot?.total ?? getStats().total;
  const subjectCount = snapshot?.subjectCounts?.length ?? getStats().counts.length;
  const goalTitle = snapshot?.goal?.title ?? state.goal.title;
  return `
    <div class="view generating-view">
      ${focusTopLine('cancel-generation', '返回', '生成中...')}
      <div class="gen-orb" aria-hidden="true">
        <span class="gen-dots"><i class="is-filled"></i><i></i><i></i></span>
      </div>
      <h1 tabindex="-1" data-autofocus>AI 正在编排你的下周计划</h1>
      <p class="gen-read">已读取 ${total} 个番茄 / ${subjectCount} 个科目 / 目标：${esc(goalTitle)}</p>
      <ol class="gen-steps" aria-label="生成步骤">
        <li class="gen-step" data-stage-step="0" data-state="done"><span class="step-box"></span><span>分析学科投入结构</span></li>
        <li class="gen-step" data-stage-step="1" data-state="done"><span class="step-box"></span><span>对齐目标与提分优先级</span></li>
        <li class="gen-step" data-stage-step="2" data-state="active"><span class="step-box"></span><span>分配每日番茄钟...</span></li>
      </ol>
      <p class="gen-hint" id="gen-hint" aria-live="polite">预计 8-12 秒，请稍候</p>
      <button type="button" class="gen-cancel" data-action="cancel-generation">取消生成</button>
    </div>`;
}

function renderFailureWire() {
  return `
    <div class="view failure-view">
      ${focusTopLine('discard-failure', '返回', '生成失败')}
      <section class="failure-card" role="alert">
        <div class="failure-icon" aria-hidden="true"><span>!</span></div>
        <h1 tabindex="-1" data-autofocus>生成失败，请检查网络后重试</h1>
        <p>已保留本周数据，不扣生成次数</p>
        <div class="failure-actions">
          <button type="button" class="primary-btn" data-action="retry-generation">重试</button>
          <button type="button" class="outline-btn" data-action="discard-failure">返回看板</button>
        </div>
      </section>
    </div>`;
}

function renderResultWire() {
  const readOnly = ui.resultMode === 'accepted' && state.acceptedPlan;
  const plan = readOnly ? state.acceptedPlan : (state.draftPlan || state.acceptedPlan);
  if (!plan) return renderDashboardWire();
  const acceptedMode = plan.status === 'accepted';
  const next = getNextWindow();
  const total = plan.totalPomodoros;
  const delta = deltaInfo(total, plan.currentTotal);
  const diagnosisHtml = esc(plan.diagnosis);
  const items = plan.items.map((item, index) => {
    const tag = item.tag ? `<span class="tag">${esc(item.tag)}</span>` : '';
    const countControl = acceptedMode
      ? `<span class="item-count item-count-readonly"><span data-item-count="${esc(item.id)}">${item.pomodoros}</span> 个</span>`
      : `<button type="button" class="item-count" data-action="open-item-edit" data-item-id="${esc(item.id)}" aria-label="调整${esc(item.subject)}的番茄数量，当前 ${item.pomodoros} 个"><span data-item-count="${esc(item.id)}">${item.pomodoros}</span> 个</button>`;
    return `
      <li class="plan-item" data-plan-item="${esc(item.id)}">
        <span class="item-index">${pad2(index + 1)}</span>
        <div class="item-top"><h3>${esc(item.subject)} / ${esc(item.task)}</h3>${countControl}</div>
        <div class="item-bottom"><p class="item-days">${formatWeekdays(item.weekdays)}</p><span class="tag-slot">${tag}</span></div>
      </li>`;
  }).join('');
  const actions = acceptedMode
    ? `<button type="button" class="outline-btn" data-action="ask-regenerate">重新生成</button><button type="button" class="primary-btn" data-action="go-dashboard">回看板</button>`
    : `<button type="button" class="outline-btn" data-action="ask-regenerate">重新生成</button><button type="button" class="primary-btn" data-action="accept-plan">确认采纳</button>`;
  return `
    <div class="view result-view">
      <div class="view-scroll result-scroll">
        <header class="result-top">
          <button type="button" class="result-back" data-action="result-back"><span class="back-chevron" aria-hidden="true"></span><span tabindex="-1" data-autofocus>下周计划</span></button>
          <div class="result-meta"><span class="result-date">${rangeLabel(next.start, next.end)}</span><span class="ai-box">AI</span></div>
        </header>
        <button type="button" class="diagnosis-card" data-action="open-diagnosis" aria-label="AI 学情诊断，点击查看诊断依据">
          <span class="diagnosis-title">AI 学情诊断</span>
          <span class="diagnosis-text">${diagnosisHtml}</span>
        </button>
        <div class="plan-heading"><h2>下周行动计划</h2><span class="plan-count">共 <span data-plan-total>${total}</span> 个</span></div>
        <ol class="plan-list">${items}</ol>
        <p class="plan-summary">合计 <span data-summary-total>${total}</span> 个番茄&nbsp; 约 <span data-plan-duration>${compactDuration(total * 25)}</span> / <span data-plan-delta>${delta.text}</span></p>
        <p class="plan-disclaimer">AI 建议仅供参考</p>
        <div class="result-actions">${actions}</div>
      </div>
    </div>`;
}

function renderAdoptedWire() {
  const plan = state.acceptedPlan;
  if (!plan) return renderDashboardWire();
  const next = getNextWindow();
  return `
    <div class="view adopted-view">
      <div class="view-scroll adopted-scroll">
        <div class="done-circle adopted-check" aria-hidden="true">${icon('check', 36, 1.8)}</div>
        <p class="eyebrow">PLAN ADOPTED</p>
        <h1 tabindex="-1" data-autofocus>已加入待办</h1>
        <p class="adopted-lead">下周行动计划已经写入待办，<br>新增的番茄记录会在下一轮继续回流。</p>
        <div class="adopted-card">
          <div class="adopted-row"><span>学习目标</span><strong>${esc(state.goal.title)} / ${esc(state.goal.target)}</strong></div>
          <div class="adopted-row"><span>计划周期</span><strong>${rangeLabel(next.start, next.end)}</strong></div>
          <div class="adopted-row"><span>行动与投入</span><strong>${plan.items.length} 项 / ${plan.totalPomodoros} 个番茄</strong></div>
          <div class="adopted-row"><span>当前状态</span><strong>已加入日程</strong></div>
        </div>
      </div>
      <div class="focus-bottom adopted-actions">
        <button type="button" class="primary-btn btn-block" data-action="adopted-view-plan">查看我的下周计划</button>
        <button type="button" class="text-btn" data-action="go-dashboard">结束，回到看板</button>
      </div>
    </div>`;
}

/* -------------------------------------------------------------------------- */
/* 渲染与事件                                                                 */
/* -------------------------------------------------------------------------- */

function renderApp({ preserveScroll = false, focusSelector = null } = {}) {
  const previousScroller = screenRoot.querySelector('.view-scroll');
  const previousScroll = preserveScroll && previousScroller ? previousScroller.scrollTop : 0;
  if (ui.screen === 'result') {
    const hasPlan = (ui.resultMode === 'accepted' && state.acceptedPlan) || state.draftPlan || state.acceptedPlan;
    if (!hasPlan) ui.screen = 'dashboard';
  }
  const renderers = {
    dashboard: renderDashboardWire,
    focus: renderFocusWire,
    generating: renderGeneratingWire,
    result: renderResultWire,
    adopted: renderAdoptedWire,
    failure: renderFailureWire,
  };
  const renderer = renderers[ui.screen] || renderDashboardWire;
  screenRoot.innerHTML = renderer();
  screenRoot.dataset.screen = ui.screen;
  const titles = { dashboard: '学情看板', focus: '专注', generating: '生成下周计划', result: '下周计划', adopted: '已加入待办', failure: '生成失败' };
  document.title = `拾周 · ${titles[ui.screen] || '学情看板'}`;
  if (preserveScroll) {
    const scroller = screenRoot.querySelector('.view-scroll');
    if (scroller) scroller.scrollTop = previousScroll;
  }
  if (focusSelector) {
    requestAnimationFrame(() => {
      const target = screenRoot.querySelector(focusSelector);
      target?.focus({ preventScroll: true });
    });
  }
  updateFocusDom();
  updateStatusClock();
}

function updateStatusClock() {
  const node = document.getElementById('status-clock');
  if (!node) return;
  const now = new Date();
  node.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

function showToast(message) {
  if (!toastRoot) return;
  toastRoot.innerHTML = `<div class="toast"><span class="toast-icon">${icon('check', 15, 2.1)}</span><span>${esc(message)}</span></div>`;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    const toast = toastRoot.querySelector('.toast');
    if (toast) toast.classList.add('is-leaving');
    showToast.timer = setTimeout(() => { toastRoot.innerHTML = ''; }, 240);
  }, 2800);
}

function beginRegenerate() {
  const returnScreen = ui.screen === 'result' ? 'result' : 'dashboard';
  closeSheet({ restoreFocus: false });
  startGeneration({ returnScreen });
}

function handleDemoAction(action) {
  if (action === 'demo-fail') {
    state.demo.failNext = !state.demo.failNext;
    if (state.demo.failNext) state.demo.timeoutNext = false;
    saveState();
    closeSheet({ restoreFocus: false });
    renderApp({ preserveScroll: true });
    showToast(state.demo.failNext ? '已设置：下次生成将模拟网络失败（仅生效一次）' : '已取消模拟网络失败');
    return true;
  }
  if (action === 'demo-timeout') {
    state.demo.timeoutNext = !state.demo.timeoutNext;
    if (state.demo.timeoutNext) state.demo.failNext = false;
    saveState();
    closeSheet({ restoreFocus: false });
    renderApp({ preserveScroll: true });
    showToast(state.demo.timeoutNext ? '已设置：下次生成将模拟超时（仅生效一次）' : '已取消模拟超时');
    return true;
  }
  if (action === 'demo-fast-forward') {
    const focus = state.focus;
    if (!focus || !['running', 'paused'].includes(focus.status)) return true;
    closeSheet({ restoreFocus: false });
    focus.status = 'running';
    focus.remainingMs = 900;
    focus.targetEndAt = currentTime() + 900;
    saveState();
    ui.screen = 'focus';
    renderApp({ focusSelector: '[data-autofocus]' });
    showToast('演示快进：当前番茄即将完成');
    return true;
  }
  if (action === 'demo-clear') {
    closeSheet({ restoreFocus: false });
    state.sessions = [];
    state.previousTotal = 0;
    state.draftPlan = null;
    state.acceptedPlan = null;
    state.focus = null;
    state.pendingRequest = null;
    state.demo = { failNext: false, timeoutNext: false };
    ui.focusDraft = null;
    ui.lastSuggestedTask = '';
    ui.screen = 'dashboard';
    saveState();
    renderApp({ focusSelector: '[data-autofocus]' });
    showToast('已清空本周记录，正在体验空态');
    return true;
  }
  if (action === 'demo-seed') {
    closeSheet({ restoreFocus: false });
    state = freshState();
    ui.screen = 'dashboard';
    ui.failure = null;
    ui.focusDraft = null;
    ui.lastSuggestedTask = '';
    ui.resultMode = 'draft';
    saveState();
    renderApp({ focusSelector: '[data-autofocus]' });
    showToast('已恢复 28 个番茄的示例数据');
    return true;
  }
  return false;
}

function handleClick(event) {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  const action = trigger.dataset.action;
  if (action === 'close-sheet') {
    closeSheet();
    return;
  }
  if (action.startsWith('demo-')) {
    handleDemoAction(action);
    return;
  }
  if (action === 'open-demo') {
    openSheet({ type: 'demo' });
    return;
  }
  if (action === 'open-ai') {
    globalThis.__SHIZHOU_CHAT__?.open?.();
    return;
  }
  if (action === 'edit-stats') {
    if (!ui.sheet) openStatsEditor();
    return;
  }
  if (action === 'stats-count-step') {
    if (ui.sheet?.type !== 'stats') return;
    const subject = trigger.dataset.subject;
    if (!SUBJECT_NAMES.includes(subject)) return;
    const counts = ui.sheet.data.counts;
    const total = SUBJECT_NAMES.reduce((sum, name) => sum + counts[name], 0);
    const next = counts[subject] + Number(trigger.dataset.dir);
    if (next < 0 || next > MAX_STATS_POMODOROS || (next > counts[subject] && total >= MAX_STATS_POMODOROS)) return;
    counts[subject] = next;
    renderSheet();
    return;
  }
  if (action === 'stats-time-step') {
    if (ui.sheet?.type !== 'stats') return;
    const counts = ui.sheet.data.counts;
    const total = SUBJECT_NAMES.reduce((sum, name) => sum + counts[name], 0);
    const target = Math.max(0, Math.min(MAX_STATS_POMODOROS, total + Number(trigger.dataset.dir)));
    if (target === total) return;
    ui.sheet.data.counts = allocateStatsCounts(counts, target);
    renderSheet();
    return;
  }
  if (action === 'edit-goal') {
    openSheet({ type: 'goal', data: { ...state.goal } });
    return;
  }
  if (action === 'open-backfill') {
    const last = getStats().last;
    const todayKey = dateKey(currentTime());
    openSheet({
      type: 'backfill',
      data: {
        subject: last?.subject && SUBJECT_NAMES.includes(last.subject) ? last.subject : '数学',
        task: '',
        count: 1,
        date: todayKey,
      },
    });
    return;
  }
  if (action === 'choose-fill-subject') {
    syncBackfillDraftFromDom();
    if (SUBJECT_NAMES.includes(trigger.dataset.subject)) ui.sheet.data.subject = trigger.dataset.subject;
    renderSheet();
    return;
  }
  if (action === 'fill-step') {
    syncBackfillDraftFromDom();
    const next = ui.sheet.data.count + Number(trigger.dataset.dir);
    ui.sheet.data.count = Math.max(1, Math.min(8, next));
    renderSheet();
    return;
  }
  if (action === 'open-focus') {
    if (state.focus && state.focus.status === 'completed') state.focus = null;
    if (!state.focus) ensureFocusDraft();
    ui.screen = 'focus';
    renderApp({ focusSelector: '[data-autofocus]' });
    return;
  }
  if (action === 'choose-focus-subject') {
    const draft = ui.focusDraft;
    if (!draft || !SUBJECT_NAMES.includes(trigger.dataset.subject)) return;
    const input = document.getElementById('focus-task');
    if (input) draft.task = input.value;
    draft.subject = trigger.dataset.subject;
    const suggestion = lastTaskForSubject(draft.subject);
    if (input && (input.value.trim() === '' || input.value === (ui.lastSuggestedTask || ''))) {
      draft.task = suggestion;
      input.value = suggestion;
    }
    ui.lastSuggestedTask = suggestion;
    screenRoot.querySelectorAll('[data-action="choose-focus-subject"]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.subject === draft.subject));
    });
    return;
  }
  if (action === 'start-focus') {
    startFocus();
    return;
  }
  if (action === 'toggle-focus') {
    toggleFocus();
    return;
  }
  if (action === 'minimize-focus' || action === 'go-dashboard') {
    ui.screen = 'dashboard';
    renderApp({ focusSelector: '[data-autofocus]' });
    return;
  }
  if (action === 'ask-end-focus') {
    if (!state.focus || !['running', 'paused'].includes(state.focus.status)) return;
    openSheet({ type: 'end-focus' });
    return;
  }
  if (action === 'confirm-end-focus') {
    confirmEndFocus();
    return;
  }
  if (action === 'accept-focus') {
    acceptFocusCompletion();
    return;
  }
  if (action === 'generate') {
    if (state.draftPlan) {
      ui.resultMode = 'draft';
      ui.screen = 'result';
      renderApp({ focusSelector: '[data-autofocus]' });
    } else {
      startGeneration();
    }
    return;
  }
  if (action === 'cancel-generation') {
    cancelGeneration();
    return;
  }
  if (action === 'retry-generation') {
    startGeneration({ retry: true });
    return;
  }
  if (action === 'discard-failure') {
    discardFailure();
    return;
  }
  if (action === 'view-draft' || action === 'view-accepted') {
    ui.resultMode = action === 'view-draft' ? 'draft' : 'accepted';
    ui.evidenceOpen = false;
    ui.screen = 'result';
    renderApp({ focusSelector: '[data-autofocus]' });
    return;
  }
  if (action === 'result-back') {
    ui.screen = 'dashboard';
    renderApp({ focusSelector: '[data-autofocus]' });
    return;
  }
  if (action === 'open-diagnosis') {
    openSheet({ type: 'diagnosis' });
    return;
  }
  if (action === 'open-item-edit') {
    if (!state.draftPlan || ui.resultMode === 'accepted') return;
    openSheet({ type: 'edit-count', data: { itemId: trigger.dataset.itemId } });
    return;
  }
  if (action === 'sheet-step-plan') {
    if (ui.sheet?.type !== 'edit-count') return;
    const itemId = trigger.dataset.stepId;
    stepPlan(itemId, Number(trigger.dataset.dir));
    renderSheet();
    return;
  }
  if (action === 'toggle-evidence') {
    ui.evidenceOpen = !ui.evidenceOpen;
    const panel = document.getElementById('evidence-panel');
    if (panel) panel.hidden = !ui.evidenceOpen;
    trigger.setAttribute('aria-expanded', String(ui.evidenceOpen));
    return;
  }
  if (action === 'step-plan') {
    stepPlan(trigger.dataset.stepId, Number(trigger.dataset.dir));
    return;
  }
  if (action === 'ask-regenerate') {
    openSheet({ type: 'regenerate' });
    return;
  }
  if (action === 'confirm-regenerate') {
    beginRegenerate();
    return;
  }
  if (action === 'accept-plan') {
    acceptPlan();
    return;
  }
  if (action === 'adopted-view-plan') {
    ui.resultMode = 'accepted';
    ui.evidenceOpen = false;
    ui.screen = 'result';
    renderApp({ focusSelector: '[data-autofocus]' });
  }
}

function handleInput(event) {
  const target = event.target;
  if (ui.sheet?.type === 'stats') {
    const form = document.getElementById('stats-form');
    const error = form?.querySelector('.form-error');
    if (event.type === 'input') {
      if (target.matches('[data-stat-subject]')) {
        const subject = target.dataset.statSubject;
        if (!SUBJECT_NAMES.includes(subject)) return;
        const counts = ui.sheet.data.counts;
        const others = SUBJECT_NAMES.reduce((sum, name) => sum + (name === subject ? 0 : counts[name]), 0);
        const raw = Number(target.value);
        const requested = Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 0;
        const value = Math.min(requested, MAX_STATS_POMODOROS - others);
        counts[subject] = value;
        if (target.value !== '' && requested > value) target.value = String(value);
        if (error) error.textContent = '';
        form.querySelectorAll('.field-invalid').forEach((el) => el.classList.remove('field-invalid'));
        updateStatsEditorDom();
      } else if (target.id === 'stats-hours' || target.id === 'stats-minutes') {
        if (error) error.textContent = '';
        form.querySelectorAll('.field-invalid').forEach((el) => el.classList.remove('field-invalid'));
      }
      return;
    }
    if (event.type === 'change') {
      if (target.matches('[data-stat-subject]')) {
        const subject = target.dataset.statSubject;
        if (!SUBJECT_NAMES.includes(subject)) return;
        const counts = ui.sheet.data.counts;
        const others = SUBJECT_NAMES.reduce((sum, name) => sum + (name === subject ? 0 : counts[name]), 0);
        const raw = Number(target.value);
        const requested = Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 0;
        counts[subject] = Math.min(requested, MAX_STATS_POMODOROS - others);
        renderSheet();
        return;
      }
      if (target.id === 'stats-hours' || target.id === 'stats-minutes') {
        applyStatsTimeInputsFromDom();
        return;
      }
    }
    return;
  }
  if (target.id === 'focus-task' && ui.focusDraft) ui.focusDraft.task = target.value;
  if (target.id === 'fill-task' && ui.sheet?.type === 'backfill') ui.sheet.data.task = target.value;
  if (target.id === 'fill-date' && ui.sheet?.type === 'backfill') ui.sheet.data.date = target.value;
}

function setFormError(form, message, fieldId) {
  const error = form.querySelector('.form-error');
  if (error) error.textContent = message;
  form.querySelectorAll('.field-invalid').forEach((el) => el.classList.remove('field-invalid'));
  if (fieldId) {
    const field = form.querySelector(`#${fieldId}`);
    field?.classList.add('field-invalid');
    field?.focus();
  }
}

function handleSubmit(event) {
  const form = event.target;
  if (form.id === 'stats-form') {
    event.preventDefault();
    if (ui.sheet?.type !== 'stats') return;
    const counts = {};
    for (const subject of SUBJECT_NAMES) {
      const field = form.querySelector(`[data-stat-subject="${subject}"]`);
      const raw = Number(field?.value);
      if (!Number.isInteger(raw) || raw < 0 || raw > MAX_STATS_POMODOROS) {
        if (field) field.classList.add('field-invalid');
        setFormError(form, `每个科目的番茄数须为 0–${MAX_STATS_POMODOROS} 的整数。`);
        field?.focus();
        return;
      }
      counts[subject] = raw;
    }
    const total = SUBJECT_NAMES.reduce((sum, name) => sum + counts[name], 0);
    if (total > MAX_STATS_POMODOROS) {
      setFormError(form, `本周完整番茄最多支持 ${MAX_STATS_POMODOROS} 个，请减少各科数量。`);
      return;
    }
    const previous = Object.fromEntries(SUBJECT_NAMES.map((name) => [name, 0]));
    for (const row of getStats().counts) {
      if (SUBJECT_NAMES.includes(row.name)) previous[row.name] = row.count;
    }
    const changed = SUBJECT_NAMES.some((name) => counts[name] !== previous[name]);
    if (!changed) {
      closeSheet({ restoreFocus: false });
      return;
    }
    const hadDraft = Boolean(state.draftPlan);
    applyWeeklyStatsCounts(counts);
    saveState();
    closeSheet({ restoreFocus: false });
    ui.screen = 'dashboard';
    ui.resultMode = 'draft';
    renderApp({ focusSelector: '[data-autofocus]' });
    showToast(hadDraft ? '本周学习数据已更新，原未采纳草稿已清空' : '本周学习数据已更新');
    return;
  }
  if (form.id === 'goal-form') {
    event.preventDefault();
    if (ui.sheet?.type !== 'goal') return;
    const title = String(form.elements.goalTitle.value || '').trim();
    const target = String(form.elements.goalTarget.value || '').trim();
    if (!title) return setFormError(form, '请填写一个简短的目标名称。', 'goal-title');
    if (!target) return setFormError(form, '请填写目标分数或一句目标描述。', 'goal-target');
    if (title.length > 18 || target.length > 20) return setFormError(form, '目标名称最多 18 字，目标描述最多 20 字。');
    state.goal = { title, target };
    saveState();
    closeSheet({ restoreFocus: false });
    renderApp({ preserveScroll: true });
    showToast('目标已更新，下次生成会使用新目标');
    return;
  }
  if (form.id === 'backfill-form') {
    event.preventDefault();
    if (ui.sheet?.type !== 'backfill') return;
    syncBackfillDraftFromDom();
    const data = ui.sheet.data;
    const task = String(form.elements.fillTask.value || '').trim().slice(0, 30) || `${data.subject}学习`;
    const count = Math.max(1, Math.min(8, Number(data.count) || 1));
    const selectedKey = String(form.elements.fillDate.value || data.date);
    const dayStart = parseDateKey(selectedKey);
    const windowNow = getCurrentWindow();
    if (!Number.isFinite(dayStart) || dayStart < windowNow.start || dayStart > windowNow.end) {
      setFormError(form, '只能补录本周窗口内的学习记录，请重新选择日期。', 'fill-date');
      return;
    }
    const sameDay = dayStart === windowNow.end;
    const spacing = 35 * 60 * 1000;
    const latestStart = sameDay ? Math.max(dayStart + 60 * 1000, currentTime() - spacing) : dayStart + 20 * 3600 * 1000;
    const firstStart = latestStart - (count - 1) * spacing;
    for (let index = 0; index < count; index += 1) {
      const startedAt = firstStart + index * spacing;
      state.sessions.push({
        id: makeId('manual'),
        subject: data.subject,
        task,
        startedAt,
        endedAt: startedAt + TOTAL_MS,
        durationMin: 25,
        status: 'completed',
        manual: true,
      });
    }
    saveState();
    closeSheet({ restoreFocus: false });
    ui.screen = 'dashboard';
    renderApp({ focusSelector: '[data-autofocus]' });
    showToast(`已补录 ${count} 个完整番茄，已计入本周看板`);
  }
}

function handleKeydown(event) {
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'd') {
    event.preventDefault();
    if (!ui.sheet) openSheet({ type: 'demo' });
    return;
  }
  if ((event.key === 'Enter' || event.key === ' ') && event.target?.matches?.('[role="button"][data-action]')) {
    event.preventDefault();
    event.target.click();
    return;
  }
  if (event.key === 'Enter' && event.target?.id === 'focus-task') {
    event.preventDefault();
    startFocus();
    return;
  }
  if (!ui.sheet) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeSheet();
    return;
  }
  if (event.key === 'Tab') {
    const sheet = sheetRoot.querySelector('.sheet');
    if (!sheet) return;
    const focusable = Array.from(sheet.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])'))
      .filter((el) => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === sheet)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

async function loadHealth() {
  if (globalThis.__SHIZHOU_OFFLINE_BUILD__) {
    ui.meta = { online: false, aiConfigured: false, model: null, offline: true };
    return;
  }
  try {
    const response = await fetch('/api/health', { cache: 'no-store' });
    if (!response.ok) throw new Error('health failed');
    const health = await response.json();
    ui.meta = { online: true, aiConfigured: Boolean(health.aiConfigured), model: health.model || null, offline: false };
  } catch {
    ui.meta = { online: false, aiConfigured: false, model: null, offline: false };
  }
}

function syncViewportFit() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  let scale = 1;
  // 手机竖屏：以草图的 375×812 为基准等比适配，既不变形也不裁切主要操作。
  if (width <= 600) scale = Math.min(1.1, width / 375, height / 812);
  document.documentElement.style.setProperty('--app-scale', String(Math.round(scale * 10000) / 10000));
}

async function init() {
  document.addEventListener('click', handleClick);
  document.addEventListener('input', handleInput);
  document.addEventListener('change', handleInput);
  document.addEventListener('submit', handleSubmit);
  document.addEventListener('keydown', handleKeydown);
  syncViewportFit();
  let resizeFrame = 0;
  const scheduleFit = () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      syncViewportFit();
    });
  };
  window.addEventListener('resize', scheduleFit);
  window.addEventListener('orientationchange', scheduleFit);
  window.visualViewport?.addEventListener('resize', scheduleFit);
  let stored = null;
  try {
    stored = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    stored = null;
  }
  if (state.focus?.status === 'completed') {
    state.focus = null;
    saveState();
  } else if (!stored) {
    saveState();
  }
  updateStatusClock();
  await loadHealth();
  renderApp({ focusSelector: '[data-autofocus]' });
  if (new URLSearchParams(window.location.search).get('demo') === '1') openSheet({ type: 'demo' });
  setInterval(tick, 200);
}

// 新站与 AI 学伴的唯一桥接点：只读取汇总学情，不允许聊天页直接操作其他状态。
Object.defineProperty(globalThis, '__SHIZHOU_APP__', {
  value: Object.freeze({ getStudySummary: getAiStudySummary }),
  configurable: false,
  writable: false,
});

init();
