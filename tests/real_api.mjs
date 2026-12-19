// 手动真接口测试（不在 npm test 里，会花约几分钱）：DEEPSEEK_API_KEY=sk-... node tests/real_api.mjs [截图路径]
import { readFileSync } from "node:fs";
import { buildReplyMessages, normalizeReply, OCR_PROMPT, splitOcr } from "../app/js/core.js";
import { chatJson, costYuan } from "../app/js/ai.js";

const key = process.env.DEEPSEEK_API_KEY;
if (!key) { console.error("需要 DEEPSEEK_API_KEY"); process.exit(2); }
const profile = { name: "小雨", how: "健身房认识的", stage: "聊得来", likes: "奶茶、猫", notes: "" };
const cases = [
  { her: "今天加班到十点，累死了😩", memory: [{ who: "我", text: "今天练腿了吗" }, { who: "她", text: "没 被老板留下了" }] },
  { her: "哦", memory: [{ who: "我", text: "我今天跑了10公里，然后去吃了个超大汉堡，还看了场电影，超级充实" }] },
  { her: "你人挺好的，不过我觉得我们还是做朋友比较合适", memory: [] },
];
let total = 0;
for (const c of cases) {
  const t0 = Date.now();
  const { obj, usage } = await chatJson({ key, messages: buildReplyMessages({ profile, me: "健身教练", memory: c.memory, pasted: [], her: c.her, goal: "" }) });
  const r = normalizeReply(obj);
  total += costYuan(usage, "deepseek-flash");
  console.log(`\n=== 她：${c.her}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  console.log(`读懂：${r.read.mood} | 兴趣 ${r.read.interest} ${r.read.interestWhy} | 潜台词 ${r.read.subtext}`);
  console.log(`别：${r.read.avoid.join(" / ")}`);
  for (const x of r.replies) console.log(`[${x.style}] ${x.text}  —— ${x.why}`);
  console.log(`下一步：${r.next}`);
}
const shot = process.argv[2];
if (shot) {
  const b64 = readFileSync(shot).toString("base64");
  const t0 = Date.now();
  const { obj, usage } = await chatJson({ key, maxTokens: 3000, messages: [{ role: "user", content: [{ type: "text", text: OCR_PROMPT }, { type: "image_url", image_url: { url: "data:image/png;base64," + b64 } }] }] });
  total += costYuan(usage, "deepseek-flash");
  const s = splitOcr(obj);
  console.log(`\n=== 截图识别 (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  console.log(JSON.stringify(s.all));
  console.log("她刚发的：", JSON.stringify(s.her));
}
console.log(`\n合计约 ¥${total.toFixed(4)}`);
