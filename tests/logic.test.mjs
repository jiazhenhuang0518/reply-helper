import test from "node:test";
import assert from "node:assert/strict";
import {
  parseChatLines, chatToText, mergeChat, buildReplyMessages, extractJson, normalizeReply,
  parseReply, splitOcr, sliceRects, humanError, SYSTEM_PROMPT, MEMORY_SEND,
  parseVoiceSamples, normalizeVoice, voiceText, shortcutVoice, SHORTCUT_PROMPT, VOICE_MARK,
} from "../app/js/core.js";
import { chat, chatJson, costYuan } from "../app/js/ai.js";
import { Store } from "../app/js/store.js";

class MemLS { constructor() { this.m = new Map(); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }

const GOOD = {
  read: { mood: "累，想被关心", interest: 4, interestWhy: "主动分享", subtext: "想你哄哄她", avoid: ["别这样回：多喝热水"] },
  replies: [
    { style: "幽默接梗", text: "辛苦了打工人", why: "轻松" },
    { style: "温柔走心", text: "早点休息", why: "共情" },
    { style: "推进一步", text: "周六带你吃火锅补补？", why: "具体邀约" },
  ],
  next: "明天问问她休息得怎么样",
};

test("聊天行：她/我前缀、中英文冒号、无前缀算她", () => {
  const r = parseChatLines("她：在吗\n我: 在\n\n今天好累");
  assert.deepEqual(r, [{ who: "她", text: "在吗" }, { who: "我", text: "在" }, { who: "她", text: "今天好累" }]);
  assert.equal(chatToText(r), "她：在吗\n我：在\n她：今天好累");
});

test("聊天记忆：重叠部分不重复，超出只留最近", () => {
  let mem = mergeChat([], [{ who: "她", text: "a" }, { who: "我", text: "b" }]);
  mem = mergeChat(mem, [{ who: "我", text: "b" }, { who: "她", text: "c" }]);
  assert.deepEqual(mem.map((m) => m.text), ["a", "b", "c"]);
  // 截图从更早的消息开始、包含记忆最后两条
  const mem2 = mergeChat([{ who: "她", text: "a" }, { who: "我", text: "b" }, { who: "她", text: "c" }], [
    { who: "她", text: "z" }, { who: "她", text: "a" }, { who: "我", text: "b" }, { who: "她", text: "c" }, { who: "她", text: "d" },
  ]);
  assert.deepEqual(mem2.map((m) => m.text), ["a", "b", "c", "d"]);
  // 只对上 1 条短句不算重叠
  const mem3 = mergeChat([{ who: "她", text: "x" }, { who: "她", text: "哈哈" }], [{ who: "我", text: "y" }, { who: "她", text: "哈哈" }, { who: "她", text: "新" }]);
  assert.equal(mem3.length, 5);
  const many = Array.from({ length: 50 }, (_, i) => ({ who: "她", text: "m" + i }));
  assert.equal(mergeChat([], many).length, 40);
  assert.equal(mergeChat([], many).at(-1).text, "m49");
});

test("提示词：带档案、关于我、记忆（没贴时）、目标；贴了就不用记忆", () => {
  const memory = Array.from({ length: 30 }, (_, i) => ({ who: i % 2 ? "我" : "她", text: "记忆" + i }));
  const msgs = buildReplyMessages({ profile: { name: "小雨", stage: "聊得来", likes: "奶茶" }, me: "健身教练", memory, pasted: [], her: "今天好累", goal: "约她出来" });
  assert.equal(msgs[0].content, SYSTEM_PROMPT);
  const u = msgs[1].content;
  for (const s of ["小雨", "聊得来", "奶茶", "健身教练", "今天好累", "约她出来", "记忆29"]) assert.ok(u.includes(s), s);
  assert.ok(!u.includes("记忆" + (29 - MEMORY_SEND)), "只带最近 16 条");
  const u2 = buildReplyMessages({ profile: {}, memory, pasted: [{ who: "她", text: "新贴的" }], her: "x" })[1].content;
  assert.ok(u2.includes("新贴的") && !u2.includes("记忆29"));
  assert.ok(SYSTEM_PROMPT.includes("json"), "JSON Output 要求提示词里有 json 字样");
});

test("解析：纯 json、代码块、前后有字都能抠；字段规整", () => {
  const s = JSON.stringify(GOOD);
  assert.equal(parseReply(s).replies.length, 3);
  assert.equal(parseReply("```json\n" + s + "\n```").read.interest, 4);
  assert.equal(parseReply("好的：" + s + " 希望有用").next, GOOD.next);
  const r = normalizeReply({ read: { interest: "9" }, replies: ["只有一句"] });
  assert.equal(r.read.interest, 5);
  assert.equal(r.replies[0].style, "幽默接梗");
  assert.throws(() => normalizeReply({ replies: [] }), /没给出回复/);
  assert.throws(() => extractJson("   "), /空内容/);
  assert.throws(() => extractJson("不是json"), /格式/);
});

test("截图识别拆分：末尾连续的她 = 她刚发的", () => {
  const r = splitOcr({ messages: [{ who: "她", text: "在吗" }, { who: "我", text: "在" }, { who: "她", text: "今天" }, { who: "她", text: "好累" }] });
  assert.equal(r.her, "今天\n好累");
  assert.deepEqual(r.context.map((m) => m.text), ["在吗", "在"]);
  assert.equal(r.lastIsMe, false);
  const r3 = splitOcr({ messages: [{ who: "我", text: "x" }, { who: "她", text: "旧" }, { who: "时间", text: "昨天 21:14" }, { who: "她", text: "新1" }, { who: "她", text: "新2" }] });
  assert.equal(r3.her, "新1\n新2");
  assert.deepEqual(r3.context.map((m) => m.text), ["x", "旧"]);
  assert.equal(r3.all.length, 4);
  const r2 = splitOcr({ messages: [{ who: "她", text: "a" }, { who: "我", text: "b" }] });
  assert.equal(r2.her, "");
  assert.equal(r2.lastIsMe, true);
});

test("长截图切段：普通截图不切，长图切成有重叠的几段并盖住到底", () => {
  assert.deepEqual(sliceRects(1080, 2340), [{ y: 0, h: 2340 }]);
  assert.deepEqual(sliceRects(1290, 2796), [{ y: 0, h: 2796 }]);
  const s = sliceRects(1080, 8000);
  assert.ok(s.length > 3);
  assert.equal(s.at(-1).y + s.at(-1).h, 8000);
  for (let i = 1; i < s.length; i++) assert.ok(s[i].y < s[i - 1].y + s[i - 1].h, "有重叠");
});

test("错误翻成人话", () => {
  assert.match(humanError(401, ""), /密钥不对/);
  assert.match(humanError(402, ""), /余额/);
  assert.match(humanError(503, ""), /过一会/);
});

test("调接口：请求格式对、关思考、要 json；坏格式自动重试一次", async () => {
  const calls = [];
  let n = 0;
  const fake = async (url, opt) => {
    calls.push({ url, body: JSON.parse(opt.body), auth: opt.headers.Authorization });
    n++;
    const content = n === 1 ? "   " : JSON.stringify(GOOD);
    return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 1000, completion_tokens: 200 } }), { status: 200 });
  };
  const { obj, usage } = await chatJson({ key: "sk-test", base: "https://x.test/", messages: [{ role: "user", content: "hi" }], fetchImpl: fake });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "https://x.test/chat/completions");
  assert.equal(calls[0].auth, "Bearer sk-test");
  assert.deepEqual(calls[0].body.thinking, { type: "disabled" });
  assert.deepEqual(calls[0].body.response_format, { type: "json_object" });
  assert.equal(obj.replies.length, 3);
  assert.ok(Math.abs(costYuan(usage, "deepseek-flash") - 0.0036) < 1e-9);
  await assert.rejects(chat({ key: "", messages: [] }), /密钥/);
  const e401 = async () => new Response('{"error":{"message":"Authentication Fails"}}', { status: 401 });
  await assert.rejects(chat({ key: "sk-x", messages: [], fetchImpl: e401 }), /密钥不对/);
});

test("本地存储：默认有一个人；增删改、记住我复制的（换一条会替换）", () => {
  const ls = new MemLS();
  const st = new Store(ls);
  assert.equal(st.profiles.length, 1);
  const p = st.addProfile({ name: "小雨" });
  st.setActive(p.id);
  st.remember(p.id, [{ who: "她", text: "好累" }]);
  st.rememberMine(p.id, "回复A", "g1");
  st.rememberMine(p.id, "回复B", "g1");
  assert.deepEqual(st.active.chat.map((m) => m.text), ["好累", "回复B"]);
  st.key = " sk-abc ";
  const st2 = new Store(ls);
  assert.equal(st2.active.name, "小雨");
  assert.equal(st2.key, "sk-abc");
  st2.removeProfile(p.id);
  assert.notEqual(st2.active.id, p.id);
  st2.wipe();
  assert.equal(new Store(ls).key, "");
});

test("我的口吻：只留我说的话、去前缀、去重", () => {
  const s = parseVoiceSamples("她：在干嘛\n我：哈哈哈哈 绝了\n对方: 周末呢\n害 我也刚下班\n哈哈哈哈 绝了\n\n" + "x".repeat(130));
  assert.deepEqual(s, ["哈哈哈哈 绝了", "害 我也刚下班"]);
});

test("我的口吻：AI 挑的例句只认样本里真有的", () => {
  const samples = ["哈哈哈哈 绝了", "害 我也刚下班", "冲"];
  const v = normalizeVoice({ card: "爱用哈哈哈；句子短", examples: ["哈哈哈哈  绝了", "编出来的一句", "冲", "冲"] }, samples);
  assert.equal(v.card, "爱用哈哈哈；句子短");
  assert.deepEqual(v.examples, ["哈哈哈哈 绝了", "冲"]);
  assert.deepEqual(normalizeVoice({ card: "短", examples: ["都是编的"] }, samples).examples, samples);
  assert.throws(() => normalizeVoice({ examples: [] }, samples), /没总结出/);
});

test("我的口吻：进回复提示词；没总结过就用原话；没填不加", () => {
  const base = { profile: { name: "小雨" }, memory: [], pasted: [], her: "好累" };
  const withCard = buildReplyMessages({ ...base, voice: { raw: "a", card: "爱用哈哈哈", examples: ["哈哈哈哈 绝了"] } })[1].content;
  assert.match(withCard, /【我平时说话的样子】/);
  assert.match(withCard, /口吻：爱用哈哈哈\n我真发过的消息（一行一条）：\n哈哈哈哈 绝了/);
  const rawOnly = buildReplyMessages({ ...base, voice: { raw: "她：嗯\n冲\n害" } })[1].content;
  assert.match(rawOnly, /我真发过的消息（一行一条）：\n冲\n害/);
  assert.doesNotMatch(buildReplyMessages(base)[1].content, /说话的样子/);
  assert.equal(voiceText({ raw: "", card: "" }), "");
});

test("我的口吻：快捷指令版是单行、能安全拼进 JSON", () => {
  const s = shortcutVoice({ card: '爱说"绝了"\\；\t句子短', examples: ["第一行", "第二\r\n行", "\u2028怪字符"] });
  assert.doesNotMatch(s, /[\n\r"\\]/);
  assert.equal(JSON.parse(`"${s}"`), s);
  assert.match(s, /口吻：爱说”绝了”；/);
  assert.match(SHORTCUT_PROMPT, new RegExp(VOICE_MARK + "$"));
});

test("Store：口吻存在设置里，刷新还在", () => {
  const ls = new MemLS();
  const st = new Store(ls);
  assert.equal(st.prefs.voice, null);
  st.setVoice({ raw: "冲" });
  st.setVoice({ card: "短" });
  assert.deepEqual(new Store(ls).prefs.voice.raw, "冲");
  assert.deepEqual(new Store(ls).prefs.voice.card, "短");
});
