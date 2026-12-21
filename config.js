/*
 * 部署后只改这里：填 Cloudflare Worker 的 HTTPS 地址（不要带结尾斜杠）。
 * 这里只放公开的 Worker 地址，绝对不能把 DeepSeek API Key 写在这个文件里。
 */
globalThis.SHIZHOU_CONFIG = {
  workerUrl: 'https://shizhou-ai-study-api.lllmm5553.workers.dev',
};
