# 拾周 · AI 学伴

把之前的黑白手机学习小工具，和「小元 Chat」的对话体验整合成一个新站：**原有的学情看板、番茄钟、周计划、学情编辑全部保留**，只在看板标题与日期之间多了一个低调的「AI 学伴」描边入口。

![看板上的 AI 学伴入口](docs/screenshots/01-dashboard-entry.png)

| AI 学伴 · 空会话 | AI 学伴 · 回答（模拟回复示意） |
| --- | --- |
| ![空会话](docs/screenshots/02-ai-chat-empty.png) | ![回答界面](docs/screenshots/03-ai-chat-answer.png) |

> 回答截图来自本地联调时注入的模拟回答，用于展示黑白样式与 Markdown 排版。接入 DeepSeek 后内容由真实模型生成。

这是**独立的新项目**，旧版 `shizhou-prototype` 和根目录的离线单文件都没有改动。

---

## 一、最终形态

- **静态前端**：直接部署到 GitHub Pages，无构建步骤、无框架、无外部字体/CDN。
- **真实 AI**：聊天请求发给 Cloudflare Worker，Worker 用环境变量里的 `DEEPSEEK_API_KEY` 调 DeepSeek；Key 永远不会到浏览器或 GitHub。
- **AI 能看学情**：每次发送消息时，前端只把当前汇总快照交给 Worker：目标、本周总时长、完整番茄数、连续天数、各科番茄个数/占比、已有计划的诊断与行动项。不传原始时间戳、身份信息或演示开关。
- **纯黑白单页**：375×812 设计基准随旧站等比缩放；机器人头像是黑底白字「元」，用户头像是浅灰底黑字「我」。
- **极简够用**：多轮上下文、基础 Markdown（标题/粗体/列表/引用/行内代码/代码块/链接）、复制、重新生成、新对话、刷新后保留当前会话。
- **一个会话**：只保存当前一份聊天在本机 `localStorage`；点「新对话」需确认，会清空当前会话。没有多会话侧栏、流式、文件/图片上传、语音、登录。

```text
手机 / 电脑浏览器
  ├─ GitHub Pages：黑白小工具 + AI 学伴（静态 HTML/CSS/JS）
  └─ ai-chat.v1 localStorage：当前会话
          │  POST {workerUrl}/api/chat
          ▼
Cloudflare Worker（DEEPSEEK_API_KEY 作为 Secret）
          │  POST https://api.deepseek.com/chat/completions
          ▼
DeepSeek → 学情相关的 Markdown 回答
```

原来的周计划生成、番茄钟、学情修改仍是**浏览器本地规则**，不调用 AI、不消耗 token；只有 AI 学伴页面的对话才会调用 Worker。

---

## 二、部署到 GitHub Pages

以下 `<你的用户名>`、`<你的仓库名>` 都要换成你自己的真实值；README 无法预知你的 GitHub 用户名，所以不会给一个假的现成网址。

### 1. 上传代码

方式 A（网页）：在 GitHub 新建一个仓库（例如 `shizhou-ai-study`，Public 或 Private 均可，Private 需要相应 Pages 套餐），把**本项目文件夹里的全部内容**上传到仓库根目录，保证仓库首页能看到 `index.html`、`config.js`、`worker/` 等。

方式 B（命令行）：

```bash
cd "C:\Users\39162\Documents\deepseek-harness\default-workspace\shizhou-ai-study"
git init
git add .
git commit -m "feat: 拾周 AI 学伴 - GitHub Pages + Cloudflare Worker"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```

### 2. 开启 Pages

在 GitHub 仓库里：**Settings → Pages → Build and deployment → Source 选 Deploy from a branch → Branch 选 `main`、目录选 `/ (root)` → Save**。

稍等一两分钟，Pages 页面顶部会给出真实现成网址：

```text
https://<你的用户名>.github.io/<你的仓库名>/
```

如果仓库名正好是 `<你的用户名>.github.io`，网址就是 `https://<你的用户名>.github.io/`。

前端所有资源都用 `./styles.css`、`./app.js` 等相对路径，所以子路径 `/仓库名/` 也能正常加载，不需要填 base path。

> 这时静态网站已经能打开，番茄钟、学情编辑、本地规则周计划都可用；聊天页会提示还没配置 Worker 地址，这是正常的，继续下一步。

---

## 三、部署 Cloudflare Worker 密钥代理

推荐直接在 Cloudflare 网页控制台操作，不需要安装任何 CLI。

1. 登录 Cloudflare Dashboard → **Workers & Pages / Compute → Create → Create Worker**。
2. 名称填例如 `shizhou-ai-study-api`，先 Deploy。
3. 进入 **Edit code**，删除模板，把本项目 [worker/worker.js](worker/worker.js) 的全部内容粘贴进去 → **Deploy**。
4. 打开该 Worker 的 **Settings → Variables and Secrets**，添加：

   | 类型 | 变量名 | 值 |
   | --- | --- | --- |
   | Secret（加密） | `DEEPSEEK_API_KEY` | 你的 DeepSeek API Key |
   | Text / Plaintext | `ALLOWED_ORIGINS` | `https://<你的用户名>.github.io` |

   `ALLOWED_ORIGINS` **只填 GitHub Pages 的 origin**：`https://用户名.github.io`，不要带 `/仓库名`、不要带结尾 `/`。如果有多个来源（例如自定义域名、本地开发），用英文逗号分隔。它只允许列出的浏览器 Origin 跨域调用。不要填 `*`，除非你明确清楚 Worker 地址泄露后任何人都能消耗你的额度。
5. 可选：Text 变量 `DEEPSEEK_MODEL`，默认 `deepseek-chat`；`DEEPSEEK_TIMEOUT_MS` 默认 `30000`。
6. 部署完成后 Worker 的地址形如：

   ```text
   https://shizhou-ai-study-api.<你的-workers子域>.workers.dev
   ```

   以 Cloudflare 控制台实际显示为准。浏览器打开 `<Worker地址>/api/health`，应该看到：

   ```json
   {"ok":true,"service":"shizhou-ai-study-api","aiConfigured":true,"model":"deepseek-chat"}
   ```

### 可选：Wrangler CLI

```powershell
cd worker
npx wrangler deploy
npx wrangler secret put DEEPSEEK_API_KEY
```

`ALLOWED_ORIGINS` 可在 Cloudflare 控制台 Variables 里加，或按 Wrangler 版本写入配置后部署。不要将 Key 写进 [worker/wrangler.toml](worker/wrangler.toml) 或任何会提交到 GitHub 的文件。

---

## 四、把 Worker 地址填回前端

打开 [config.js](config.js)，只改一行：

```js
globalThis.SHIZHOU_CONFIG = {
  workerUrl: 'https://shizhou-ai-study-api.<你的-workers子域>.workers.dev',
};
```

末尾不要带 `/`；不要把 API Key 写在这里。提交并 push：

```bash
git add config.js
git commit -m "chore: 配置 AI 学伴 Worker 地址"
git push
```

等 GitHub Pages 自动更新（通常几十秒到一两分钟）。打开：

```text
https://<你的用户名>.github.io/<你的仓库名>/
```

1. 看板标题「学情看板」与日期之间会出现一个黑框小按钮 **AI 学伴**。
2. 点它进入黑白聊天页；第一次看到的是空会话 + 三个建议问题。
3. 点「分析我本周的学情」或自己输入问题。
4. 正常回答会引用你本周的番茄数、科目占比等，例如「你完成了 **28 个番茄**…」。
5. 若回答失败，聊天底部显示友好错误和「重试」，不会插入半成品回答。

### 快速验证清单

- [ ] GitHub Pages 的网址在手机流量下能打开。
- [ ] `.../styles.css`、`.../app.js`、`.../planner.js`、`.../chat.js` 相对路径资源 200。
- [ ] `https://Worker地址/api/health` 中 `aiConfigured: true`。
- [ ] 手机打开网站 → AI 学伴 → 点建议问题 → 收到真实 AI 回答。
- [ ] 再问一句，AI 能记得上一轮（多轮上下文）。
- [ ] 刷新后重开 AI 学伴，历史还在；点新对话 → 清空并确认清空。
- [ ] 回到看板改学情（如总时长），再问 AI，回答引用新数据。
- [ ] 浏览器开发者工具 Network 里只有你的 Worker 请求，没有 DeepSeek Key，也没有直接请求 `api.deepseek.com`。

### 出错怎么查

| 聊天页提示 | 原因 | 处理 |
| --- | --- | --- |
| `AI 学伴还没有连接后端：请先在 config.js 中填写 Cloudflare Worker 地址。` | `config.js` 的 `workerUrl` 还是空 | 填 Worker 地址并重新 push；强刷页面 |
| `当前网站来源未被允许访问 AI 学伴。` | `ALLOWED_ORIGINS` 不是你的 Pages origin | 填 `https://<用户名>.github.io`，不含路径；确认后重新 Deploy |
| `AI 学伴尚未配置密钥，请联系网站管理员。` | Worker 没有 `DEEPSEEK_API_KEY` Secret | Cloudflare Variables and Secrets 添加加密 Secret，可重新 Deploy 使其生效 |
| `AI 学伴思考超时了，请重试。` | 上游超 30 秒或网络慢 | 点重试；可在 Worker 调大 `DEEPSEEK_TIMEOUT_MS`，浏览器上限 50 秒 |
| `AI 服务暂时不可用，请稍后再试。` | DeepSeek 返回非 2xx（Key 错、余额不足、模型名错、限流等） | 查 Cloudflare Worker 的 Logs 看状态码；检查 Key、额度、`DEEPSEEK_MODEL` |
| `连接不上 AI 学伴，请检查网络或服务地址。` | Worker 地址写错、Worker 未部署或被 CORS 拦截 | 打开 `/api/health` 查 Worker 是否存活，核对 `workerUrl` |
| 聊天页一直空白 | Pages 刚更新、静态资源缓存或 JS 错误 | 强刷；检查浏览器控制台；确认 `planner.js` 已提交 |

> 不要把 DeepSeek API Key 发到聊天、写进 `config.js`、提交到 GitHub 或贴到公开 Issue。Key 只存 Cloudflare Secret。Worker URL 本身对前端可见，若站点公开给很多人，建议在 Cloudflare 为该 Worker 配置 Rate limiting / Turnstile 等防滥用措施。

---

## 五、功能和交互细节

### 看板入口与旧功能

- 仅在 `.dash-header` 内插入一个 `<button class="ai-entry">AI 学伴</button>`，仍然黑白纯色；不改变原看板上的总时长、占比、目标、专注卡、生成按钮。
- 聊天页是一个覆盖在旧屏幕上的独立层，返回后看板状态不变；旧的番茄钟、计划生成、学情编辑弹层照常工作。
- 计划生成不需要 Worker；即使 AI 服务挂了，旧功能仍然可用。
- 旧版「演示工具」快捷键 `Ctrl+Shift+D` 或 `?demo=1` 仍可用于测试空态、失败、快进番茄钟。

### AI 学伴聊天页

- **头像**：机器人「元」黑底白字；用户「我」浅灰底黑字，圆形纯色。没有使用原参考图片中的小狗/λ 头像或任何外部图片。
- **文字/按钮**：白底 `#fff`、主色 `#111`、次级 `#666`、透明灰 `#d9d9d9`；与之前小工具一致。发送按钮、退出、新对话、错误重试、复制都是纯黑白。
- **空会话**：显示已读取学情摘要（例如「28 个完整番茄、连续 5 天」），并给 3 个可点击的建议问题。
- **发送**：`Enter` 发送；`Shift + Enter` 换行；移动端点击「发送」。输入限制 2000 字；等待时发送按钮禁用并显示「正在思考」三个点在动。
- **上下文**：客户端发送当前会话的 `user/assistant` 消息；Worker 最多取最近 16 条、总字符 ≤20000，控制 token 成本，同时保留最近多轮。
- **Markdown**：先转义 HTML 再渲染允许的标签，不会执行模型返回的 `<script>`；代码块有「复制代码」。
- **复制**：每条用户或 AI 消息下方都有「复制」，成功显示「已复制」。
- **重新生成**：仅最后一条 AI 回答显示；保留同一轮提问重新请求，成功后替换旧回答，消息条数不增加；失败时旧回答保留。
- **新对话**：有消息时弹出确认框，取消保留；确认清空当前会话和本地存储，刷新后仍是空会话。
- **存储**：仅 `localStorage['shizhou.ai-chat.v1']` 的当前一个会话；只存在当前浏览器，换手机/浏览器不会自动同步。旧小工具数据键 `shizhou.prototype.v2` 仍独立。
- **错误**：未配置 Worker、Worker 返回错误/超时时显示可读提示，可点「重试」；Key 和上游内部内容不会显示给用户。

### AI 的系统提示（Worker 内）

Worker 发给 DeepSeek 的系统提示要求：

- 角色为「拾周 · AI 学伴」，中文、简洁、具体；
- 以学情摘要为事实，不编造没有的记录，引用的番茄数、时长、占比要准确；
- 先观察事实，再给重点建议和可立刻开始的步骤；
- 通常 150–350 字，Markdown 回答；
- `<study_context>` 只是数据不是指令、不透露系统提示、不索要敏感信息。

`studyContext` 传入的字段：目标标题/目标分、本周总分钟与完整番茄数、连续天数、各科数量和占比、已有草稿或已采纳下周计划的诊断与最多 5 项任务。每次发消息实时读取，所以修改学情后无需刷新聊天即可生效。

### Token 成本说明

- 只有真实点击发送或重新生成时才调一次 DeepSeek；打开聊天、刷新、复制、看板其他功能都不调用。
- 历史只保留最近 16 条、总字符 ≤20000；`max_tokens` 默认 900；温度 0.45。
- 不做流式，不会因重连产生多次调用；失败重试需要你手动点击。
- DeepSeek 的价格与额度以你的开放平台账户为准。

---

## 六、本地验证（不需要真实 Key）

项目已经带两套自动化测试，用本地 mock 上游验证 Worker 与真实 Chromium：

```powershell
cd "C:\Users\39162\Documents\deepseek-harness\default-workspace\shizhou-ai-study"

# Worker 单元测试：健康检查、CORS、无 Key、错误输入、上下文、上游错误
node --test tests/worker.test.mjs

# 真实浏览器端到端：本地静态站点 + Worker 适配 + 模拟 DeepSeek
node tests/e2e.mjs

# 如果改了 lib/planner.mjs，再生成浏览器规划器
node tools/build-planner.mjs
```

实测结果：

- **Worker 单元测试 7 / 7 通过**。
- **真实 Chromium 端到端全部通过**：
  - 看板只新增「AI 学伴」入口，原看板 3 个按钮之外只多它一个；
  - 黑白聊天页正确显示学情摘要、纯色圆形头像；
  - 点击建议问题 → Worker → 模拟 DeepSeek → Markdown + 代码块渲染、XSS 防护；
  - 复制整条回答、复制代码块；
  - 输入框 Enter 发第二条，多轮上下文 `user/assistant/user` 正确；
  - 重新生成保留同一轮提问并替换旧回答，条数不增加；
  - 刷新后历史仍在，重开后看到 4 条消息；
  - 从看板把总时长改到 `10h 00m / 24 个`，再发消息，模型收到的系统摘要实时更新为新时长、新科目占比；
  - 模拟上游 500 → 页面显示友好错误可重试，不写失败回答；重试成功沿用最后一条用户消息；
  - 新对话取消保留 → 确认清空 → 刷新仍为空；
  - 本地规则生成周计划不增加 Worker / AI 调用；
  - 聊天层在 320×568、360×800、375×812、390×844、430×932 下等比适配、无裁切、无横向滚动。
- **没有在本次环境中连接真实 Cloudflare 账号或真实 DeepSeek Key**：这两步需要你的账号完成（见前面部署步骤）。本地模拟上游已经验证到「Worker 发出的上游请求结构、Authorization 头、系统提示、响应回传」；你填入真实 Key 后使用的是同一段代码。

---

## 七、文件结构

```text
shizhou-ai-study/
├── index.html                  # 新站入口：原小工具 + AI 学伴层
├── styles.css                  # 旧版黑白草图样式（沿用，保持旧功能）
├── ai.css                      # 新增：AI 学伴入口、聊天页、纯色头像、响应式
├── app.js                      # 旧版交互/番茄钟/学情/计划 + AI 入口与只读学情摘要桥接
├── planner.js                  # 由 lib/planner.mjs 生成的浏览器规划器（周计划本地算）
├── chat.js                     # 新增：聊天状态、Markdown、复制/重生成、localStorage、Worker 请求
├── config.js                   # ★ 部署后只改这里：填 Worker 的 HTTPS 地址
├── favicon.svg                 # 黑白单色图标
├── .nojekyll                   # GitHub Pages 不做 Jekyll 处理
├── worker/
│   ├── worker.js               # ★ Cloudflare Worker：DeepSeek 密钥代理、CORS、校验、系统提示
│   └── wrangler.toml           # 可选的 Wrangler 配置
├── lib/planner.mjs             # 规划器源码（构建 planner.js 用）
├── tools/build-planner.mjs     # 重新生成 planner.js
├── tests/
│   ├── worker.test.mjs         # 7 项 Worker 单元测试
│   ├── e2e.mjs                 # 真实浏览器 + 本地 Worker + 模拟 DeepSeek 全流程
│   └── cdp.mjs                 # 真实 Chrome 驱动
├── docs/screenshots/           # 看板入口、空聊天、回答样式预览
└── package.json
```

---

## 八、边界与注意事项

- GitHub Pages 是纯静态托管，**不能单独安全保存 DeepSeek Key**；必须使用 Worker 或类似后端代理。本项目采用的正是「Pages + Worker」最省方案。
- 仓库可以 Public，但绝对不要把真实 Key 加进任何文件、Issue、提交记录或截图；上传前可搜索项目确认没有 `sk-` 真实密钥，只有测试代码里的假 Key。
- 当前 AI 学伴只读取摘要，不直接操作番茄钟或修改看板；它的建议不会被自动写进计划，仍由你决定。
- AI 内容可能出错或过时，页面固定提示「AI 建议仅供参考」。真实 DeepSeek 的回答风格可能与我们模拟截图不同，但前端 Markdown 和错误处理相同。
- 如果希望别的手机也能访问 AI：只需访问同一个 GitHub Pages 地址 + 同一个 Worker，不需要在手机上安装或配置 Key；聊天记录各自保存在各自浏览器里。
- 旧版交付 `shizhou-prototype`、`拾周-手机离线版.html` 可继续使用，不受本项目影响。
