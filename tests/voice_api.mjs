// 手动真接口测试「我的口吻」：DEEPSEEK_API_KEY=sk-... node tests/voice_api.mjs
// 用一组风格很明显的假样本（不是真人数据）：爱打哈哈哈、不用句号、空格断句、常说害/绝了/整
import { VOICE_PROMPT, parseVoiceSamples, normalizeVoice, buildReplyMessages, normalizeReply, shortcutVoice } from "../app/js/core.js";
import { chatJson, costYuan } from "../app/js/ai.js";

const key = process.env.DEEPSEEK_API_KEY;
if (!key) { console.error("需要 DEEPSEEK_API_KEY"); process.exit(2); }
const RAW = `她：你周末干嘛了
我：害 睡到中午 然后去撸铁了
哈哈哈哈哈哈哈 绝了
我也刚下班 累成狗
走 周六整一顿火锅
你这也太离谱了吧哈哈哈
ok 那我等你
腿练废了 明天上楼梯得扶墙
不至于不至于
哈哈哈哈 你是懂的
今天学员做深蹲 膝盖内扣 给我急的
吃了没
我寻思也是
妥了
有点东西
害 小问题
那必须的
晚点聊 我先去带课
这谁顶得住
冲`;
let total = 0;
const samples = parseVoiceSamples(RAW);
let t0 = Date.now();
const { obj, usage } = await chatJson({ key, messages: [{ role: "system", content: VOICE_PROMPT }, { role: "user", content: samples.join("\n") }] });
total += costYuan(usage, "deepseek-flash");
const voice = { raw: RAW, ...normalizeVoice(obj, samples) };
console.log(`样本 ${samples.length} 条；总结 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log("口吻卡：", voice.card);
console.log("例句：", voice.examples.join(" / "));
console.log("快捷指令版长度：", shortcutVoice(voice).length);

const profile = { name: "小雨", how: "健身房认识的", stage: "聊得来", likes: "奶茶、猫" };
const cases = ["今天加班到十点，累死了😩", "你周末有空吗，想去看那个新上的电影"];
for (const her of cases) {
  for (const v of [null, voice]) {
    t0 = Date.now();
    const r = await chatJson({ key, messages: buildReplyMessages({ profile, me: "健身教练", voice: v, memory: [], pasted: [], her, goal: "" }) });
    total += costYuan(r.usage, "deepseek-flash");
    const res = normalizeReply(r.obj);
    console.log(`\n=== 她：${her} ｜ ${v ? "有口吻" : "没口吻"} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    for (const x of res.replies) console.log(`[${x.style}] ${x.text}`);
  }
}
console.log(`\n合计约 ¥${total.toFixed(4)}`);
