// 调 DeepSeek（OpenAI 兼容格式）。密钥只从调用方传进来，代码里不放任何密钥。
import { humanError, extractJson } from "./core.js";

export const DEFAULT_BASE = "https://api.deepseek.com";
export const MODELS = {
  "deepseek-flash": "快·便宜（推荐，能看截图）",
  "deepseek-v4-pro": "更聪明·贵约 4 倍（看不了截图）",
};

export async function chat({ key, base = DEFAULT_BASE, model = "deepseek-flash", messages, think = false, maxTokens, timeout = 60000, fetchImpl = fetch }) {
  if (!key) throw new Error("还没填 DeepSeek 密钥：去「设置」填一下");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), think ? timeout * 2 : timeout);
  const body = {
    model,
    messages,
    response_format: { type: "json_object" },
    thinking: { type: think ? "enabled" : "disabled" },
    max_tokens: maxTokens || (think ? 6000 : 1500),
    stream: false,
  };
  if (think) body.reasoning_effort = "high";
  let r;
  try {
    r = await fetchImpl(base.replace(/\/+$/, "") + "/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "等太久了没回应，检查网络后再试" : "连不上 DeepSeek：检查一下网络");
  } finally {
    clearTimeout(timer);
  }
  const txt = await r.text();
  if (!r.ok) throw new Error(humanError(r.status, txt));
  let data;
  try { data = JSON.parse(txt); } catch { throw new Error("DeepSeek 返回的内容看不懂"); }
  const msg = data.choices && data.choices[0] && data.choices[0].message;
  return { content: (msg && msg.content) || "", usage: data.usage || null };
}

// 要 json 的调用：格式坏了自动再试一次
export async function chatJson(opts) {
  let lastErr;
  for (let i = 0; i < 2; i++) {
    try {
      const { content, usage } = await chat(opts);
      return { obj: extractJson(content), usage };
    } catch (e) {
      lastErr = e;
      if (!/格式|空内容/.test(e.message)) throw e;
    }
  }
  throw lastErr;
}

// 粗算花了多少钱（按高峰价：flash 入 2 / 出 8 元每百万 token；pro 入 9 / 出 27）
export function costYuan(usage, model) {
  if (!usage) return 0;
  const [pin, pout] = model === "deepseek-v4-pro" ? [9, 27] : [2, 8];
  return ((usage.prompt_tokens || 0) * pin + (usage.completion_tokens || 0) * pout) / 1e6;
}
