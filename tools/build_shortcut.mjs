#!/usr/bin/env node
// 生成「高情商回复」iOS 快捷指令：截屏（或分享进来的图）→ DeepSeek 看图 → 读懂她 + 3 条回复 → 选一条复制
// 用法：node tools/build_shortcut.mjs [--test-url http://localhost:8790/api/chat/completions [--test-voice 口吻文件]]
// 正式版：导入时问密钥和「我的口吻」（文件里不带密钥），签名后放到 app/shortcut/高情商回复.shortcut
// 测试版（--test-url）：不带密钥问题、最后直接输出结果不弹选单，给 Mac 上 `shortcuts run` 自动测
import { writeFileSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SHORTCUT_PROMPT, VOICE_MARK } from "../app/js/core.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const testUrl = argv.includes("--test-url") ? argv[argv.indexOf("--test-url") + 1] : "";
const testVoice = argv.includes("--test-voice") ? readFileSync(argv[argv.indexOf("--test-voice") + 1], "utf8") : "";
const NAME = testUrl ? "高情商回复测试" : "高情商回复";
const OBJ = "\uFFFC";

// ---------- 快捷指令的数据格式 ----------
const id = () => randomUUID().toUpperCase();
const out = (uuid, name) => ({ Type: "ActionOutput", OutputUUID: uuid, OutputName: name });
const EXT = { Type: "ExtensionInput" };
const att = (a) => ({ Value: a, WFSerializationType: "WFTextTokenAttachment" });
// 文字里插变量：parts 是字符串或变量；位置按 UTF-16 算（和 NSString 一致）
function tstr(...parts) {
  let s = "";
  const ranges = {};
  for (const p of parts) {
    if (typeof p === "string") s += p;
    else { ranges[`{${s.length}, 1}`] = p; s += OBJ; }
  }
  return { Value: { string: s, attachmentsByRange: ranges }, WFSerializationType: "WFTextTokenString" };
}
const act = (identifier, params = {}) => ({ WFWorkflowActionIdentifier: identifier, WFWorkflowActionParameters: params });

const K = id(), G1 = id(), IF1 = id(), RS = id(), CV = id(), B64 = id(), BODY = id(), RESP = id(), ERR = id(), G2 = id(),
  RTXT = id(), CH = id(), FI = id(), CT = id(), DJ = id(), SUM = id(), REP = id(), PICK = id(), V = id(), VR = id();

// 请求体：先用占位符生成合法 JSON，再把占位符换成 base64 变量
const MARK = "@@B64@@";
const body = JSON.stringify({
  model: "deepseek-flash",
  thinking: { type: "disabled" },
  response_format: { type: "json_object" },
  max_tokens: 1500,
  messages: [
    { role: "system", content: SHORTCUT_PROMPT },
    { role: "user", content: [{ type: "image_url", image_url: { url: "data:image/jpeg;base64," + MARK } }] },
  ],
});
// 文字顺序：system（含口吻占位）在前，user（含图片占位）在后
const parts = body.split(new RegExp(`${VOICE_MARK}|${MARK}`));
if (parts.length !== 3 || body.indexOf(VOICE_MARK) > body.indexOf(MARK)) throw new Error("请求体占位符不对");
const [bodyA, bodyB, bodyC] = parts;

const headers = (items) => ({
  Value: {
    WFDictionaryFieldValueItems: items.map(([k, v]) => ({
      WFItemType: 0,
      WFKey: tstr(k),
      WFValue: Array.isArray(v) ? tstr(...v) : tstr(v),
    })),
  },
  WFSerializationType: "WFDictionaryFieldValue",
});

const actions = [
  act("is.workflow.actions.comment", { WFCommentActionText: "高情商回复：在微信聊天界面运行（建议设成「轻点背面两下」），或在相册里把聊天截图分享给它。密钥只存在这个快捷指令里。" }),
  ...(testUrl ? [] : [act("is.workflow.actions.gettext", { UUID: K, WFTextActionText: "" })]),
  act("is.workflow.actions.comment", { WFCommentActionText: "↓ 下面是我的口吻（网页「设置 → 我的口吻 → 复制给快捷指令」后粘到这里替换；可以留空）" }),
  act("is.workflow.actions.gettext", { UUID: V, WFTextActionText: testVoice }),
  // 口吻是直接拼进 JSON 字符串的：引号、反斜杠、换行会让请求体坏掉，统一换成空格
  act("is.workflow.actions.text.replace", { UUID: VR, WFInput: tstr(out(V, "Text")), WFReplaceTextFind: '["\\\\\\r\\n\\t]', WFReplaceTextReplace: " ", WFReplaceTextRegularExpression: true, WFReplaceTextCaseSensitive: false }),
  // 有分享进来的图就用它，没有就截屏
  act("is.workflow.actions.conditional", { GroupingIdentifier: G1, WFControlFlowMode: 0, WFCondition: 100, WFInput: { Type: "Variable", Variable: att(EXT) } }),
  act("is.workflow.actions.getvariable", { WFVariable: att(EXT) }),
  act("is.workflow.actions.conditional", { GroupingIdentifier: G1, WFControlFlowMode: 1 }),
  act("is.workflow.actions.takescreenshot", {}),
  act("is.workflow.actions.conditional", { GroupingIdentifier: G1, WFControlFlowMode: 2, UUID: IF1 }),
  act("is.workflow.actions.image.resize", { UUID: RS, WFImage: att(out(IF1, "If Result")), WFImageResizeWidth: "1080" }),
  act("is.workflow.actions.image.convert", { UUID: CV, WFInput: att(out(RS, "Resized Image")), WFImageFormat: "JPEG", WFImageCompressionQuality: 0.75, WFImagePreserveMetadata: false }),
  // 不换行：默认每 76 字符换行会让 JSON 字符串非法
  act("is.workflow.actions.base64encode", { UUID: B64, WFInput: att(out(CV, "Converted Image")), WFEncodeMode: "Encode", WFBase64LineBreakMode: "None" }),
  act("is.workflow.actions.gettext", { UUID: BODY, WFTextActionText: tstr(bodyA, out(VR, "Updated Text"), bodyB, out(B64, "Base64 Encoded"), bodyC) }),
  act("is.workflow.actions.downloadurl", {
    UUID: RESP,
    WFURL: testUrl || "https://api.deepseek.com/chat/completions",
    WFHTTPMethod: "POST",
    ShowHeaders: true,
    WFHTTPHeaders: headers([
      ["Content-Type", "application/json"],
      ["Authorization", testUrl ? "Bearer sk-viaproxy" : ["Bearer ", out(K, "Text")]],
    ]),
    WFHTTPBodyType: "File",
    WFRequestVariable: att(out(BODY, "Text")),
  }),
  // 出错（密钥不对、余额不够）时接口返回 {"error":{"message":...}}
  // 新版快捷指令取不存在的键会直接报错停下，所以先把返回内容当文字看有没有 "error"，有再取
  act("is.workflow.actions.gettext", { UUID: RTXT, WFTextActionText: tstr(out(RESP, "Contents of URL")) }),
  act("is.workflow.actions.conditional", { GroupingIdentifier: G2, WFControlFlowMode: 0, WFCondition: 99, WFConditionalActionString: '"error"', WFInput: { Type: "Variable", Variable: att(out(RTXT, "Text")) } }),
  act("is.workflow.actions.getvalueforkey", { UUID: ERR, WFInput: att(out(RESP, "Contents of URL")), WFDictionaryKey: "error.message", WFGetDictionaryValueType: "Value" }),
  act("is.workflow.actions.alert", {
    WFAlertActionTitle: "没成功",
    WFAlertActionMessage: tstr("DeepSeek 说：", out(ERR, "Dictionary Value"), "\n\n常见原因：密钥不对（删掉这个快捷指令重新导入，填对密钥）；余额不够（去 platform.deepseek.com 充值）。"),
    WFAlertActionCancelButtonShown: false,
  }),
  act("is.workflow.actions.exit", {}),
  act("is.workflow.actions.conditional", { GroupingIdentifier: G2, WFControlFlowMode: 2 }),
  act("is.workflow.actions.getvalueforkey", { UUID: CH, WFInput: att(out(RESP, "Contents of URL")), WFDictionaryKey: "choices", WFGetDictionaryValueType: "Value" }),
  act("is.workflow.actions.getitemfromlist", { UUID: FI, WFInput: att(out(CH, "Dictionary Value")), WFItemSpecifier: "First Item" }),
  act("is.workflow.actions.getvalueforkey", { UUID: CT, WFInput: att(out(FI, "Item from List")), WFDictionaryKey: "message.content", WFGetDictionaryValueType: "Value" }),
  act("is.workflow.actions.detect.dictionary", { UUID: DJ, WFInput: att(out(CT, "Dictionary Value")) }),
  act("is.workflow.actions.getvalueforkey", { UUID: SUM, WFInput: att(out(DJ, "Dictionary")), WFDictionaryKey: "summary", WFGetDictionaryValueType: "Value" }),
  act("is.workflow.actions.getvalueforkey", { UUID: REP, WFInput: att(out(DJ, "Dictionary")), WFDictionaryKey: "replies", WFGetDictionaryValueType: "Value" }),
  ...(testUrl
    ? [act("is.workflow.actions.output", { WFOutput: tstr(out(SUM, "Dictionary Value"), "\n=====\n", out(REP, "Dictionary Value")) })]
    : [
      act("is.workflow.actions.choosefromlist", { UUID: PICK, WFInput: att(out(REP, "Dictionary Value")), WFChooseFromListActionPrompt: tstr(out(SUM, "Dictionary Value"), "\n\n点一条复制：") }),
      act("is.workflow.actions.setclipboard", { WFInput: att(out(PICK, "Chosen Item")) }),
      act("is.workflow.actions.notification", { WFNotificationActionTitle: "已复制", WFNotificationActionBody: "去微信输入框长按粘贴，改成你的口气再发", WFNotificationActionSound: false }),
    ]),
];

const workflow = {
  WFWorkflowMinimumClientVersion: 900,
  WFWorkflowMinimumClientVersionString: "900",
  WFWorkflowClientVersion: "2605.0.5",
  WFWorkflowIcon: { WFWorkflowIconStartColor: 4282601983, WFWorkflowIconGlyphNumber: 59446 },
  WFWorkflowTypes: ["ActionExtension"],
  WFWorkflowInputContentItemClasses: ["WFImageContentItem"],
  WFWorkflowOutputContentItemClasses: [],
  WFWorkflowHasShortcutInputVariables: true,
  WFWorkflowImportQuestions: testUrl ? [] : [{
    ActionIndex: 1,
    Category: "Parameter",
    ParameterKey: "WFTextActionText",
    Text: "粘贴你的 DeepSeek 密钥（sk- 开头那串，在 platform.deepseek.com → API keys 创建）",
    DefaultValue: "",
  }, {
    ActionIndex: 3,
    Category: "Parameter",
    ParameterKey: "WFTextActionText",
    Text: "我的口吻（可以留空）：在网页「设置 → 我的口吻」点「复制给快捷指令」，粘到这里，回复就照你的说话习惯写",
    DefaultValue: "",
  }],
  WFWorkflowActions: actions,
};

// ---------- 写 XML plist ----------
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function plist(v, ind = "") {
  const n = ind + "\t";
  if (Array.isArray(v)) return v.length ? `<array>\n${v.map((x) => n + plist(x, n)).join("\n")}\n${ind}</array>` : "<array/>";
  if (v && typeof v === "object") {
    const ks = Object.keys(v);
    return ks.length ? `<dict>\n${ks.map((k) => `${n}<key>${esc(k)}</key>\n${n}${plist(v[k], n)}`).join("\n")}\n${ind}</dict>` : "<dict/>";
  }
  if (typeof v === "boolean") return v ? "<true/>" : "<false/>";
  if (typeof v === "number") return Number.isInteger(v) ? `<integer>${v}</integer>` : `<real>${v}</real>`;
  return `<string>${esc(String(v))}</string>`;
}
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n${plist(workflow)}\n</plist>\n`;

const outDir = testUrl ? join(ROOT, "tests", "shortcut") : join(ROOT, "app", "shortcut");
mkdirSync(outDir, { recursive: true });
const unsigned = join(outDir, NAME + ".unsigned.shortcut");
const signed = join(outDir, NAME + ".shortcut");
writeFileSync(unsigned, xml);
execFileSync("plutil", ["-lint", unsigned], { stdio: "inherit" });
execFileSync("shortcuts", ["sign", "--mode", "anyone", "--input", unsigned, "--output", signed], { stdio: "inherit" });
rmSync(unsigned);
console.log("ok", signed);
