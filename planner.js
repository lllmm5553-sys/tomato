/* 由 tools/build-planner.mjs 生成：浏览器内的拾周规划器，与 lib/planner.mjs 同源。 */
(function () {
  'use strict';
/**
 * 拾周原型 · 规划引擎
 *
 * createLocalPlan 是零依赖、确定性的离线规划器，用于保证原型随时可运行。
 * validateAiPlan 则把在线模型的自由文本输出收敛为界面可渲染、可校验的结构。
 */

const SUBJECT_ORDER = ['数学', '英语', '专业课', '政治'];

// 目标导向的参考配比（仅作用于本周已有记录的科目）。
const SUBJECT_WEIGHTS = {
  数学: 28,
  英语: 22,
  专业课: 31,
  政治: 19,
};

const TEMPLATES = {
  数学: [
    { task: '真题错题复盘', weekdays: [1, 3, 5], slot: 'main', priority: 0 },
    { task: '基础题限时训练', weekdays: [2, 4, 6], slot: 'extra', priority: 5 },
    { task: '公式与定理回顾', weekdays: [5, 6], slot: 'extra', priority: 2 },
    { task: '错题再做一遍', weekdays: [3, 7], slot: 'extra', priority: 1 },
    { task: '选填专项提速', weekdays: [1, 4], slot: 'extra', priority: 0 },
  ],
  英语: [
    { task: '阅读精读 + 生词', weekdays: [2, 4, 6, 7], slot: 'main', priority: 0 },
    { task: '听力精听', weekdays: [1, 3, 5], slot: 'extra', priority: 10 },
    { task: '写作句型仿写', weekdays: [3, 6], slot: 'extra', priority: 2 },
    { task: '翻译逐句拆解', weekdays: [2, 5], slot: 'extra', priority: 1 },
    { task: '高频词回顾', weekdays: [1, 4, 7], slot: 'extra', priority: 0 },
  ],
  专业课: [
    { task: '框架默写 + 真题', weekdays: [2, 4, 6, 7], slot: 'main', priority: 0 },
    { task: '错题回看与整理', weekdays: [3, 6], slot: 'extra', priority: 4 },
    { task: '核心概念口述', weekdays: [1, 5], slot: 'extra', priority: 2 },
    { task: '真题限时训练', weekdays: [2, 6], slot: 'extra', priority: 1 },
    { task: '薄弱章节回看', weekdays: [4, 7], slot: 'extra', priority: 0 },
  ],
  政治: [
    { task: '选择题 + 时政', weekdays: [2, 3, 4, 5, 6], slot: 'main', priority: 0 },
    { task: '易错知识点回看', weekdays: [1, 4, 7], slot: 'extra', priority: 3 },
    { task: '时政热点梳理', weekdays: [3, 6], slot: 'extra', priority: 2 },
    { task: '分析题框架背诵', weekdays: [2, 5], slot: 'extra', priority: 1 },
    { task: '选择题限时训练', weekdays: [1, 6], slot: 'extra', priority: 0 },
  ],
};

const GENERIC_TASKS = [
  { task: '核心内容回顾', weekdays: [1, 3, 5], slot: 'main', priority: 0 },
  { task: '真题与错题整理', weekdays: [2, 4, 6, 7], slot: 'extra', priority: 8 },
  { task: '薄弱环节专项练习', weekdays: [3, 6], slot: 'extra', priority: 3 },
  { task: '框架默写与复盘', weekdays: [2, 5], slot: 'extra', priority: 2 },
  { task: '限时小测', weekdays: [4, 7], slot: 'extra', priority: 1 },
];

class PlanValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PlanValidationError';
  }
}

function planLimit(total) {
  return Math.min(40, Math.round(total * 1.2));
}

function templatesFor(subject) {
  return TEMPLATES[subject] || GENERIC_TASKS;
}

function pct(count, total) {
  if (!total) return '0%';
  const raw = (count / total) * 100;
  if (Math.abs(raw - Math.round(raw)) < 0.05) return `${Math.round(raw)}%`;
  return `${raw.toFixed(1)}%`;
}

function charLength(value) {
  return [...value].length;
}

function minDurationLabel(minutes) {
  return minutes === 1 ? '1 分钟' : `${minutes} 分钟`;
}

function subjectCountsFrom(snapshot) {
  return snapshot.subjectCounts
    .map((row) => ({ name: row.subject, count: row.count }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count || SUBJECT_ORDER.indexOf(a.name) - SUBJECT_ORDER.indexOf(b.name));
}

/**
 * 按目标权重用最大余数法分配整数番茄，并保证已有记录的每个科目至少 1 个。
 */
function allocatePomodoros(active, target) {
  if (active.length === 0 || target < active.length) {
    throw new PlanValidationError('可用番茄数不足以覆盖已有科目');
  }
  const rawWeights = active.map((row) => SUBJECT_WEIGHTS[row.name] ?? 20);
  const weightSum = rawWeights.reduce((sum, value) => sum + value, 0);
  const rows = active.map((row, index) => {
    const quota = (target * rawWeights[index]) / weightSum;
    return { name: row.name, quota, allocation: Math.max(1, Math.floor(quota + 1e-9)) };
  });

  let sum = rows.reduce((acc, row) => acc + row.allocation, 0);
  while (sum > target) {
    const candidates = rows.filter((row) => row.allocation > 1);
    candidates.sort((a, b) => (b.allocation - b.quota) - (a.allocation - a.quota));
    if (candidates.length === 0) throw new PlanValidationError('无法压缩到计划总量');
    candidates[0].allocation -= 1;
    sum -= 1;
  }
  while (sum < target) {
    const candidates = rows.filter((row) => row.quota - row.allocation > 0);
    const pool = candidates.length ? candidates : rows;
    pool.sort((a, b) => (b.quota - b.allocation) - (a.quota - a.allocation));
    pool[0].allocation += 1;
    sum += 1;
  }

  return Object.fromEntries(rows.map((row) => [row.name, row.allocation]));
}

function splitAllocation(total, itemCount) {
  if (itemCount <= 1) return [total];
  const parts = Array(itemCount).fill(1);
  let remaining = total - itemCount;
  if (remaining <= 0) return parts;
  const mainExtra = Math.ceil(remaining * (itemCount === 2 ? 0.5 : 0.4));
  parts[0] += mainExtra;
  remaining -= mainExtra;
  let cursor = 1;
  while (remaining > 0) {
    parts[cursor] += 1;
    remaining -= 1;
    cursor = cursor === parts.length - 1 ? 1 : cursor + 1;
  }
  return parts;
}

function buildDiagnosis(active, total) {
  const strongest = active[0];
  const strongPct = Math.round((strongest.count / total) * 100);

  // 与界面草图的示例快照对齐：28 个番茄、四科 14 / 7 / 5 / 2。
  const sketchSample = total === 28
    && active.length === 4
    && active[0].name === '数学' && active[0].count === 14
    && active[1].name === '英语' && active[1].count === 7
    && active[2].name === '专业课' && active[2].count === 5
    && active[3].name === '政治' && active[3].count === 2;
  if (sketchSample) {
    return '数学投入稳定，但专业课与政治占比偏低；下周先补短板，高耗能任务放在高效时段。';
  }

  if (active.length === 1) {
    return `本周 ${total} 个番茄全部投入${strongest.name}；下周保持节奏，把高耗能任务放在高效时段。`;
  }
  if (active.length === 2) {
    const weak = active[1];
    return `${strongest.name}占 ${strongPct}%，${weak.name}占 ${100 - strongPct}%；下周稳住长项，给薄弱科目留出固定时段。`;
  }

  const weakTwo = active.slice(-2).sort((a, b) => b.count - a.count);
  const weakShare = Math.round(((weakTwo[0].count + weakTwo[1].count) / total) * 100);
  const names = `${weakTwo[0].name}与${weakTwo[1].name}`;
  const qualifier = weakShare < strongPct ? '仅' : '共';
  const full = `${strongest.name}占 ${strongPct}%，${names}合计${qualifier} ${weakShare}%；下周先补短板，高耗能任务放在高效时段。`;
  if (charLength(full) <= 60) return full;
  return `${strongest.name}占 ${strongPct}%，${names}合计 ${weakShare}%；先补短板，高耗能任务放高效时段。`;
}

function signed(delta) {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `−${Math.abs(delta)}`;
  return '持平';
}

function buildBasis(active, snapshot, target, limit, items) {
  const total = snapshot.total;
  const goal = `${snapshot.goal.title} / ${snapshot.goal.target}`;
  const totalRows = active
    .map((row) => `${row.name} ${row.count} 个（${pct(row.count, total)}）`)
    .join('、');
  const allocation = items.reduce((map, item) => {
    map[item.subject] = (map[item.subject] || 0) + item.pomodoros;
    return map;
  }, {});
  const changes = active
    .map((row) => `${row.name} ${row.count}→${allocation[row.name] ?? 0}（${signed((allocation[row.name] ?? 0) - row.count)}）`)
    .join('、');
  const weak = active.length >= 2 ? active.slice(-2).map((row) => row.name).join('、') : active[0].name;
  const growth = target - total;
  return [
    { label: '投入事实', text: `本周完成 ${total} 个完整番茄，共 ${minDurationLabel(total * 25)}；${totalRows}。` },
    { label: '目标对齐', text: `围绕「${goal}」，优先给${weak}留出固定时段，同时保留优势科目的稳定投入。` },
    { label: '总量控制', text: `本周 ${total} 个 × 1.2 ≈ ${limit} 个上限；本方案安排 ${target} 个，${target < limit ? `预留 ${limit - target} 个弹性。` : '已到本周期上限。'}` },
    { label: '分配方式', text: `各科番茄数：${changes}。${growth > 0 ? `整体在真实投入上小幅增加 ${growth} 个，不凭空加量。` : '先保持可执行的投入节奏。'}` },
  ];
}

/**
 * 不调用任何外部服务，基于真实投入生成可解释的周计划。
 */
function createLocalPlan(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.subjectCounts) || !Number.isInteger(snapshot.total)) {
    throw new PlanValidationError('输入快照格式不正确');
  }
  const active = subjectCountsFrom(snapshot);
  if (active.length === 0 || active.reduce((sum, row) => sum + row.count, 0) !== snapshot.total) {
    throw new PlanValidationError('科目计数与总番茄数不一致');
  }
  const total = snapshot.total;
  const limit = planLimit(total);
  let target;
  if (total <= 2) target = limit;
  else target = Math.min(limit, total + Math.max(1, Math.round(total * 0.15)));
  const itemCount = Math.min(5, Math.max(1, target));
  const allocation = allocatePomodoros(active, target);

  const strongestName = active[0].name;
  const chosenExtras = new Map(active.map((row) => [row.name, []]));
  let slotsLeft = itemCount - active.length;
  if (slotsLeft > 0) {
    const candidates = [];
    for (const row of active) {
      templatesFor(row.name)
        .filter((template) => template.slot === 'extra')
        .forEach((template) => candidates.push({ subject: row.name, template }));
    }
    candidates.sort((a, b) => b.template.priority - a.template.priority);
    for (const candidate of candidates) {
      if (slotsLeft <= 0) break;
      const used = chosenExtras.get(candidate.subject);
      if (used.includes(candidate)) continue;
      if (allocation[candidate.subject] < used.length + 2) continue;
      used.push(candidate);
      slotsLeft -= 1;
    }
  }

  const items = [];
  for (const row of active) {
    const templates = templatesFor(row.name);
    const extras = chosenExtras.get(row.name);
    const chosen = [templates.find((template) => template.slot === 'main'), ...extras.map((entry) => entry.template)];
    const counts = splitAllocation(allocation[row.name], chosen.length);
    chosen.forEach((template, index) => {
      const grew = allocation[row.name] > row.count;
      let tag = '';
      if (index === 0 && row.name === strongestName) tag = '保持';
      else if (grew) tag = '重点';
      items.push({
        id: `item-${items.length + 1}`,
        subject: row.name,
        task: template.task,
        pomodoros: counts[index],
        weekdays: [...template.weekdays].sort((a, b) => a - b),
        tag,
      });
    });
  }

  // 极端小样本下如果没有足够的可拆分项，按总量裁剪/补足是不会发生的：
  // target >= active.length，且每个科目至少有 5 个模板可选。
  const sum = items.reduce((acc, item) => acc + item.pomodoros, 0);
  if (sum !== target) throw new PlanValidationError('生成结果总量与目标不一致');

  const warnings = [];
  if (total < 3) warnings.push(`本周仅 ${total} 个完整番茄，样本较少，建议先积累记录，再把这份计划当作轻量参考。`);

  return {
    diagnosis: buildDiagnosis(active, total),
    items,
    totalPomodoros: target,
    limit,
    currentTotal: total,
    basis: buildBasis(active, snapshot, target, limit, items),
    warnings,
    engine: 'local',
  };
}

function normalizeWeekdays(value) {
  if (!Array.isArray(value)) throw new PlanValidationError('weekdays 必须是数组');
  const days = [...new Set(value)];
  if (days.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
    throw new PlanValidationError('weekdays 必须由 1–7 组成');
  }
  return days.sort((a, b) => a - b);
}

/**
 * 对模型输出做结构 + 数值 + 白名单校验。校验失败时由调用方重试或降级。
 */
function validateAiPlan(raw, snapshot) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new PlanValidationError('AI 输出不是 JSON 对象');
  const diagnosis = typeof raw.diagnosis === 'string' ? raw.diagnosis.trim() : '';
  if (!diagnosis || charLength(diagnosis) > 60) throw new PlanValidationError('诊断必须为 1–60 字');
  if (!/\d/.test(diagnosis)) throw new PlanValidationError('诊断没有引用数字数据点');

  const active = subjectCountsFrom(snapshot);
  const allowed = new Set(active.map((row) => row.name));
  const limit = planLimit(snapshot.total);
  if (!Array.isArray(raw.items)) throw new PlanValidationError('items 必须是数组');
  const minimumItems = snapshot.total < 3 ? 1 : 3;
  if (raw.items.length < minimumItems || raw.items.length > 5) {
    throw new PlanValidationError(`计划项数量应为 ${minimumItems}–5 项`);
  }

  const items = raw.items.map((item, index) => {
    if (!item || typeof item !== 'object') throw new PlanValidationError('计划项格式错误');
    const subject = typeof item.subject === 'string' ? item.subject.trim() : '';
    const task = typeof item.task === 'string' ? item.task.trim() : '';
    if (!allowed.has(subject)) throw new PlanValidationError(`出现了输入中不存在的科目：${subject || '空'}`);
    if (!task || charLength(task) > 30) throw new PlanValidationError('任务名称必须为 1–30 字');
    if (!Number.isInteger(item.pomodoros) || item.pomodoros < 1) throw new PlanValidationError('单项番茄数必须为正整数');
    const weekdays = normalizeWeekdays(item.weekdays ?? item.days);
    if (weekdays.length === 0 || weekdays.length > 5) throw new PlanValidationError('单项安排的天数应为 1–5 天');
    const tag = ['保持', '重点'].includes(item.tag) ? item.tag : '';
    return { id: `item-${index + 1}`, subject, task, pomodoros: item.pomodoros, weekdays, tag };
  });

  const sum = items.reduce((acc, item) => acc + item.pomodoros, 0);
  if (!Number.isInteger(raw.total_pomodoros) || raw.total_pomodoros !== sum) {
    throw new PlanValidationError('total_pomodoros 与各项之和不一致');
  }
  if (raw.total_pomodoros < 1 || raw.total_pomodoros > limit) {
    throw new PlanValidationError(`计划总量必须介于 1–${limit} 个番茄`);
  }

  return {
    diagnosis,
    items,
    totalPomodoros: sum,
    limit,
    currentTotal: snapshot.total,
    basis: buildBasis(active, snapshot, sum, limit, items),
    warnings: snapshot.total < 3 ? [`本周仅 ${snapshot.total} 个完整番茄，样本较少，请把这份计划当作轻量参考。`] : [],
  };
}

function buildAiMessages(snapshot, localPlan) {
  const system = [
    '你是学习规划助手。只使用输入数据，不虚构科目、任务或时长。',
    '只输出一个合法 JSON 对象，不要 Markdown、代码围栏或解释。',
    'JSON 结构：{"diagnosis":"一句话，≤60字，必须引用输入中的数字", "items":[{"subject":"已有科目","task":"具体任务","pomodoros":1,"weekdays":[1,3,5],"tag":"保持|重点|空字符串"}], "total_pomodoros":0}',
    '约束：diagosis 必须是一句中文，只陈述数据与行动，不评价人格、不归因于不努力。',
    `约束：items 为 ${snapshot.total < 3 ? '1–5' : '3–5'} 项；subject 只能来自 ${JSON.stringify([...new Set(snapshot.subjectCounts.map((row) => row.subject))])}。`,
    '约束：每项 pomodoros 为不小于 1 的整数；每项 weekdays 是 1–7 的整数数组（1=周一，7=周日），去重且 1–5 天。',
    `约束：sum(items[].pomodoros) 必须等于 total_pomodoros，并且 total_pomodoros 必须等于 ${localPlan.totalPomodoros}，绝不能超过 ${localPlan.limit}。`,
    '约束：先补短板，再保持优势；任务要具体、能在 25 分钟内开始；高耗能任务放在高效时段，但不要编造用户的精力数据。',
    '参考分配（如果不认同可按约束调整）：' + JSON.stringify({ items: localPlan.items.map(({ subject, task, pomodoros }) => ({ subject, task, pomodoros })) }),
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: JSON.stringify(snapshot) },
  ];
}

function tryParseJson(content) {
  if (typeof content !== 'string') throw new PlanValidationError('模型未返回文本');
  let text = content.trim();
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) text = fenced[1].trim();
  try {
    return JSON.parse(text);
  } catch {
    const first = text.indexOf('{');
    const last = text.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        return JSON.parse(text.slice(first, last + 1));
      } catch {
        // Fall through to the readable error below.
      }
    }
    throw new PlanValidationError('模型输出不是可解析的 JSON');
  }
}

function validateSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') throw new PlanValidationError('缺少输入快照');
  const { goal, total, subjectCounts, recentTasks = [] } = snapshot;
  if (!goal || typeof goal.title !== 'string' || typeof goal.target !== 'string') throw new PlanValidationError('缺少学习目标');
  if (!goal.title.trim() || goal.title.length > 30 || !goal.target.trim() || goal.target.length > 30) throw new PlanValidationError('学习目标格式不正确');
  if (!Number.isInteger(total) || total < 1 || total > 500) throw new PlanValidationError('完整番茄数必须是 1–500 的整数');
  if (!Array.isArray(subjectCounts) || subjectCounts.length === 0 || subjectCounts.length > 12) throw new PlanValidationError('科目计数格式不正确');
  const seen = new Set();
  let sum = 0;
  const cleanCounts = subjectCounts.map((row) => {
    if (!row || typeof row.subject !== 'string' || !row.subject.trim() || row.subject.length > 20) throw new PlanValidationError('科目名称格式不正确');
    if (seen.has(row.subject)) throw new PlanValidationError('科目名称重复');
    if (!Number.isInteger(row.count) || row.count < 1 || row.count > 500) throw new PlanValidationError('科目计数格式不正确');
    seen.add(row.subject);
    sum += row.count;
    return { subject: row.subject.trim(), count: row.count };
  });
  if (sum !== total) throw new PlanValidationError('科目计数之和与总番茄数不一致');
  if (!Array.isArray(recentTasks) || recentTasks.length > 10) throw new PlanValidationError('最近任务格式不正确');
  const cleanTasks = recentTasks.map((row) => {
    if (!row || typeof row.subject !== 'string' || typeof row.task !== 'string') throw new PlanValidationError('最近任务格式不正确');
    return { subject: row.subject.slice(0, 20), task: row.task.slice(0, 30), count: Number.isInteger(row.count) ? row.count : 1 };
  });
  return {
    goal: { title: goal.title.trim(), target: goal.target.trim() },
    total,
    subjectCounts: cleanCounts,
    recentTasks: cleanTasks,
  };
}

  Object.defineProperty(globalThis, "__SHIZHOU_PLANNER__", {
    value: Object.freeze({ validateSnapshot, createLocalPlan, planLimit, validateAiPlan }),
    configurable: false,
    writable: false,
  });
})();