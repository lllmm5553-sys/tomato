/*
 * 直连版配置：当前前端 https://lllmm5553-sys.github.io/tomato/
 * 浏览器会直接请求下面的 DeepSeek 官方接口。
 * 这里不要填写任何 API Key：Key 由用户在聊天页「设置 Key」输入，只保存在其浏览器。
 */
globalThis.SHIZHOU_CONFIG = {
  deepseekApiUrl: 'https://api.deepseek.com/chat/completions',
  deepseekModel: 'deepseek-chat',
};
