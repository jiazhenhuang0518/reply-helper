// 纯逻辑（不碰界面和网络）：拼提示词、解析 AI 回答、拆分截图识别结果、整理聊天记忆
// node 测试直接 import 这个文件

export const STAGES = ["刚加上好友", "聊过几次", "聊得来", "约过见面", "暧昧中", "在一起了"];
export const STYLES = ["幽默接梗", "温柔走心", "推进一步"];
export const MEMORY_KEEP = 40;   // 每个人最多记住多少条聊天
export const MEMORY_SEND = 16;   // 每次带给 AI 多少条
export const VOICE_MARK = "@@VOICE@@"; // 快捷指令生成时换成「我的口吻」那一栏

// 网页版和快捷指令共用的回复原则
export const PRINCIPLES = `你是一位情商很高、真诚的恋爱沟通教练，帮用户（男生）回复他正在追的女生发来的微信消息。

原则：
1. 真诚有分寸：不 PUA、不打压贬低、不撒谎、不操控情绪；不替用户编造他没说过的经历和身份；尊重她的边界。
2. 像真人发微信：口语、简短，长度和她差不多（她发一句，你也别回一大段）。给了「我平时说话的样子」就照着他的用词、口头禅、语气词、句子长短、标点和表情习惯来写，让人看不出是 AI 写的，像他本人打的字（只学说法，不照搬内容；他的口头禅如果油腻也别学）；没给就用普通年轻人的微信口语，表情最多 1 个。
3. 先接住情绪再说事：她抱怨、累、难过时先共情，不讲道理、不急着给建议。
4. 给她好接的话头：接梗、轻松提问、分享一件小事；不要查户口式连环问。
5. 看兴趣度推进：兴趣高时给具体、低压力的邀约（时间+做什么）；兴趣低时降温、少主动、留空间。
6. 不要：舔（过度夸、无底线迁就、长篇表忠心）、说教、自嗨、过早表白、阴阳怪气、油腻土味情话。
7. 如果她明确拒绝或表示不舒服，第 3 条改成得体收住的回复，并建议暂停，不给死缠烂打的话术。`;

export const SYSTEM_PROMPT = `${PRINCIPLES}

只输出 json，格式：
{"read":{"mood":"她现在的情绪，一句话","interest":3,"interestWhy":"为什么这么判断，一句话","subtext":"这句话背后可能的意思，一句话","avoid":["别这样回：……（1~3 条，每条一句）"]},
"replies":[{"style":"幽默接梗","text":"可以直接发出去的回复","why":"为什么这样回，一句话"},{"style":"温柔走心","text":"……","why":"……"},{"style":"推进一步","text":"……","why":"……"}],
"next":"接下来怎么走，一句话建议"}

interest 是 1~5 的整数（1=很冷淡，3=正常聊，5=明显对你有意思）。replies 必须正好 3 条，风格依次是 幽默接梗、温柔走心、推进一步（不适合推进时第 3 条 style 写「得体收一收」，next 里建议暂停）。全部用中文。`;

// 快捷指令用：一张截图一次请求，直接出「读懂她」+ 3 条回复（选单里只能放纯文字，所以格式更扁）
export const SHORTCUT_PROMPT = `${PRINCIPLES}

用户会发来一张微信聊天截图：右边的气泡（通常是绿色）是用户发的，左边的是她发的。
先看懂前面聊了什么，再针对截图里她最后发的那几条消息来回复。如果截图不是聊天界面，summary 写「这张截图里没看到聊天」，replies 写 3 条简短的使用提示。

只输出 json，格式：
{"summary":"读懂她：情绪……｜兴趣度 3/5｜潜台词……｜别说：……","replies":["幽默接梗的回复","温柔走心的回复","推进一步的回复（不适合推进时换成得体收住的回复）"]}

summary 控制在 80 字以内。replies 正好 3 条，每条是可以直接发出去的话，不要加序号和风格名。全部用中文。

【我平时说话的样子】（空着就用普通年轻人的微信口语）${VOICE_MARK}`;

// 「我的口吻」：贴进来的我平时真发过的消息 → AI 总结成口吻卡 + 挑代表性原话，生成回复时一起带上
export const VOICE_MAX = 80;   // 最多留多少条原话
export const VOICE_SEND = 20;  // 每次带给 AI 多少条例句

export const VOICE_PROMPT = `下面是用户（男生）平时在微信上真实发出去的消息，一行一条（跟谁聊的都有）。请总结他的说话习惯，好让 AI 以后替他写回复时，读起来就像他本人打的字。
只总结说话方式，不评价内容和人品。

只输出 json：{"card":"口吻卡","examples":["原话1","原话2"]}
card：120 字以内，用分号隔开，写清这些（样本里真有的才写）：常用口头禅和语气词；句子长短、爱不爱拆成几条发；标点习惯（用不用句号问号、爱用空格或波浪号、连打哈哈哈的长度）；表情和颜文字；整体语气（贫、直、冷幽默、温和……）；网络用语、方言、中英混用。
examples：从样本里原样挑 12~20 条最能代表他说话方式的，一个字都不要改；优先挑有特点的日常聊天，不挑带电话、地址、全名这类隐私的。`;

// 贴进来的文字 → 我说的话（「她：」「他：」「对方：」开头的行跳过，「我：」开头的去掉前缀，没前缀的都算我说的）
export function parseVoiceSamples(text) {
  const out = [];
  const seen = new Set();
  for (const raw of String(text || "").split(/\n+/)) {
    let line = raw.trim();
    const m = line.match(/^(她|他|对方|我)\s*[:：]\s*(.*)$/);
    if (m) { if (m[1] !== "我") continue; line = m[2].trim(); }
    if (!line || line.length > 120 || seen.has(line)) continue;
    seen.add(line);
    out.push(line);
  }
  return out.slice(-VOICE_MAX);
}

// AI 的总结 → {card, examples}；examples 只留样本里真有的原话，防止 AI 改写或编造
export function normalizeVoice(obj, samples) {
  const r = obj && typeof obj === "object" ? obj : {};
  const card = clean(r.card).slice(0, 300);
  const have = new Map(samples.map((s) => [clean(s), s]));
  const seen = new Set();
  const examples = (Array.isArray(r.examples) ? r.examples : [])
    .map((x) => have.get(clean(x)))
    .filter((x) => x && !seen.has(x) && seen.add(x))
    .slice(0, VOICE_SEND);
  if (!card) throw new Error("AI 没总结出口吻，多贴几条再试");
  return { card, examples: examples.length ? examples : samples.slice(-VOICE_SEND) };
}

// 带给 AI 的口吻说明；没总结过就直接用最近的原话
export function voiceText(v) {
  if (!v) return "";
  const card = clean(v.card);
  const ex = (Array.isArray(v.examples) && v.examples.length ? v.examples : parseVoiceSamples(v.raw).slice(-VOICE_SEND))
    .map((s) => String(s).trim()).filter(Boolean).slice(0, VOICE_SEND);
  if (!card && !ex.length) return "";
  return [card ? `口吻：${card}` : "", ex.length ? `我真发过的消息（一行一条）：\n${ex.join("\n")}` : ""].filter(Boolean).join("\n");
}

// 给快捷指令用的单行版本：快捷指令是把它直接拼进 JSON 字符串里的，所以去掉引号、反斜杠和换行
export function shortcutVoice(v) {
  return voiceText(v)
    .replace(/\\/g, "")
    .replace(/"/g, "”")
    .replace(/\s*[\r\n]+\s*/g, " ｜ ")
    .replace(/[\u0000-\u001f\u2028\u2029]/g, " ")
    .slice(0, 1200);
}

export const OCR_PROMPT = `下面是聊天截图（微信 / QQ 等，可能是一张长图切成的几段，按顺序给出）。请按从上到下的顺序识别每一条消息。
右边的气泡（通常是绿色或蓝色）是“我”发的，左边的是“她”发的。
聊天中间的时间分隔（如「昨天 21:14」）写成 {"who":"时间","text":"昨天 21:14"}。
忽略：系统提示、输入框、顶部标题栏。表情包写成 [表情]，图片写成 [图片]，语音写成 [语音]，转账/红包写成 [转账]。
几段图之间有重叠时，重复的消息只写一次。
只输出 json：{"messages":[{"who":"她","text":"……"},{"who":"我","text":"……"}]}`;

const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

// "她：xxx" / "我: xxx" / "xxx" → {who, text}；没写是谁的行算她说的
export function parseChatLines(text) {
  const out = [];
  for (const raw of String(text || "").split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(她|我)\s*[:：]\s*(.*)$/);
    if (m) { if (m[2].trim()) out.push({ who: m[1], text: m[2].trim() }); }
    else out.push({ who: "她", text: line });
  }
  return out;
}

export const chatToText = (list) => list.map((m) => `${m.who}：${m.text}`).join("\n");

// 把新的几条接到记忆后面：跟记忆最后一段重复的不再加
export function mergeChat(memory, incoming, keep = MEMORY_KEEP) {
  const mem = [...(memory || [])];
  const key = (m) => m.who + "|" + clean(m.text);
  const memKeys = mem.slice(-MEMORY_KEEP).map(key);
  const inKeys = incoming.map(key);
  // 截图常常从更早的消息开始：找 incoming 里最靠后的位置 j，使 incoming[..j) 的结尾和记忆的结尾对得上，只记 j 之后的
  // 只对上 1 条（像「哈哈」这种）容易误判，所以至少要对上 2 条，除非 incoming 从头到 j 就只有这 1 条
  let skip = 0;
  for (let j = inKeys.length; j > 0 && !skip; j--) {
    const n = Math.min(j, memKeys.length);
    if (!n || (n < 2 && j > 1)) continue;
    if (inKeys.slice(j - n, j).join("\n") === memKeys.slice(-n).join("\n")) skip = j;
  }
  const now = Date.now();
  for (const m of incoming.slice(skip)) {
    if (!clean(m.text)) continue;
    mem.push({ who: m.who === "我" ? "我" : "她", text: clean(m.text), t: m.t || now });
  }
  return mem.slice(-keep);
}

export function profileBlock(p) {
  if (!p) return "（没填）";
  const rows = [
    ["称呼", p.name],
    ["怎么认识的", p.how],
    ["现在到哪一步", p.stage],
    ["她喜欢 / 平时在忙", p.likes],
    ["要注意的", p.notes],
  ].filter(([, v]) => clean(v));
  return rows.length ? rows.map(([k, v]) => `${k}：${clean(v)}`).join("\n") : "（没填）";
}

// 拼成发给 AI 的消息
export function buildReplyMessages({ profile, me, voice, memory, pasted, her, goal }) {
  const ctx = pasted && pasted.length ? pasted : (memory || []).slice(-MEMORY_SEND);
  const vt = voiceText(voice);
  const parts = [
    `【她的档案】\n${profileBlock(profile)}`,
    clean(me) ? `【关于我（只能用这里写的，别编）】\n${clean(me)}` : "",
    vt ? `【我平时说话的样子】（3 条回复都照这个口吻写：用词、语气词、句子长短、标点、表情跟我一样；只学说法，别照搬内容）\n${vt}` : "",
    ctx.length ? `【之前的聊天（从早到晚）】\n${chatToText(ctx)}` : "【之前的聊天】（没有）",
    `【她刚发来的】\n${String(her || "").trim()}`,
    clean(goal) ? `【我这次想达到】\n${clean(goal)}` : "",
    "请按要求输出 json。",
  ].filter(Boolean);
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: parts.join("\n\n") },
  ];
}

// 从 AI 回答里抠出 json（兼容 ```json 包裹、前后多余文字）
export function extractJson(text) {
  const s = String(text || "").trim();
  if (!s) throw new Error("AI 返回了空内容");
  try { return JSON.parse(s); } catch {}
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) { try { return JSON.parse(fence[1]); } catch {} }
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch {} }
  throw new Error("AI 回答的格式不对");
}

export function normalizeReply(obj) {
  const r = obj && typeof obj === "object" ? obj : {};
  const read = r.read && typeof r.read === "object" ? r.read : {};
  let interest = Math.round(Number(read.interest));
  if (!Number.isFinite(interest)) interest = 0;
  interest = Math.max(0, Math.min(5, interest));
  const avoid = (Array.isArray(read.avoid) ? read.avoid : read.avoid ? [read.avoid] : [])
    .map(clean).filter(Boolean).slice(0, 3);
  const replies = (Array.isArray(r.replies) ? r.replies : [])
    .map((x, i) => (typeof x === "string" ? { text: x } : x || {}))
    .map((x, i) => ({ style: clean(x.style) || STYLES[i] || "回复", text: String(x.text ?? "").trim(), why: clean(x.why) }))
    .filter((x) => x.text)
    .slice(0, 3);
  if (!replies.length) throw new Error("AI 没给出回复");
  return {
    read: { mood: clean(read.mood), interest, interestWhy: clean(read.interestWhy), subtext: clean(read.subtext), avoid },
    replies,
    next: clean(r.next),
  };
}

export const parseReply = (text) => normalizeReply(extractJson(text));

// 截图识别结果 → 最后连着的「她」= 她刚发的；前面的 = 之前的聊天
// 中间隔了时间分隔的旧消息不算「刚发的」
export function splitOcr(obj) {
  const raw = (obj && Array.isArray(obj.messages) ? obj.messages : [])
    .map((m) => {
      const w = String(m.who);
      return { who: /时间|time/i.test(w) ? "时间" : /我|me|right/i.test(w) ? "我" : "她", text: clean(m.text) };
    })
    .filter((m) => m.text);
  let i = raw.length;
  while (i > 0 && raw[i - 1].who === "她") i--;
  const chat = (l) => l.filter((m) => m.who !== "时间");
  const all = chat(raw);
  const her = raw.slice(i);
  return { all, context: chat(raw.slice(0, i)), her: her.map((m) => m.text).join("\n"), lastIsMe: all.length > 0 && !her.length };
}

// 长截图切段：DeepSeek 会把每张图缩到约 130 万像素，太长的图字会糊，所以按宽高比切开
// 普通全面屏截图（约 1:2.2）不切；比 1:2.6 还长的才切
export function sliceRects(w, h, maxRatio = 2.2, overlap = 0.06) {
  const seg = Math.round(w * maxRatio);
  if (h <= w * 2.6) return [{ y: 0, h }];
  const step = Math.round(seg * (1 - overlap));
  const out = [];
  for (let y = 0; y < h; y += step) {
    const hh = Math.min(seg, h - y);
    out.push({ y, h: hh });
    if (y + hh >= h) break;
  }
  return out.slice(0, 12);
}

// 把接口错误翻成人话
export function humanError(status, bodyText = "") {
  const b = String(bodyText).toLowerCase();
  if (status === 401 || b.includes("authentication")) return "密钥不对：去「设置」检查 DeepSeek 密钥有没有粘完整";
  if (status === 402 || b.includes("insufficient")) return "DeepSeek 余额不够了：去 platform.deepseek.com 充值（充 10 元能用很久）";
  if (status === 429) return "点得太快了，等几秒再试";
  if (status === 400 && b.includes("image")) return "这张图 AI 看不了，换一张截图试试（JPG / PNG）";
  if (status >= 500) return "DeepSeek 那边暂时出问题了，过一会再试";
  return `出错了（${status}）：${String(bodyText).slice(0, 120)}`;
}
