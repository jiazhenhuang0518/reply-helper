# 高情商回复 · 项目说明（给 Droid）

定位：**素材**（自用工具；开发过程可当「用 AI 做软件」的教程素材）。

## 是什么
纯静态 PWA（无构建、无框架、原生 ES 模块），部署目录 = `app/`。粘贴她的消息或聊天截图 → DeepSeek 读懂她（情绪 / 兴趣度 / 潜台词 / 别这样回）+ 3 条回复（幽默接梗 / 温柔走心 / 推进一步，不适合推进时改「得体收一收」）→ 点复制并记进聊天记忆。界面全中文、大白话。

## 结构
- `app/js/core.js` 纯逻辑：系统提示词 `SYSTEM_PROMPT`（真诚、不 PUA、拒绝就收住）、`buildReplyMessages`、`parseReply`（抠 json + 规整）、截图识别 `OCR_PROMPT` + `splitOcr`（时间分隔之后她连着发的 = 她刚发的）、`mergeChat`（聊天记忆去重：找记忆结尾在 incoming 里对上的位置，至少对上 2 条）、`sliceRects`（比 1:2.6 还长的截图才切段）。
- `app/js/ai.js` 调 DeepSeek（`/chat/completions`，`response_format: json_object`，默认 `thinking: disabled`；格式坏了自动重试一次）；`costYuan` 按高峰价估算。
- `app/js/store.js` localStorage：`hq.state`（profiles / active / prefs）、`hq.key`（密钥单独存）。每个人：`name how stage likes notes chat[] last{her,res,t}`。
- `app/js/pages/` 三页：`reply.js`（回她）、`profiles.js`（档案）、`settings.js`（设置）。草稿按人存 sessionStorage `hq.d.<id>.<her|ctx|goal>`。
- `app/js/image.js` 截图压到宽 1080、长图切段，转 JPEG data URL。
- 术语词典 `app/js/glossary.js` + `term("名词")`（UI 四件套）。

## 快捷指令版（在微信里用，iPhone）
- `node tools/build_shortcut.mjs` 生成并签名 `app/shortcut/高情商回复.shortcut`（`shortcuts sign --mode anyone`，要本机登录 iCloud）。提示词用 `core.js` 的 `SHORTCUT_PROMPT`（共用 `PRINCIPLES`），一张截图一次请求，输出扁平 `{summary, replies[3]}` 给「从列表中选取」用。
- 流程：有分享进来的图就用、否则截屏 → 宽 1080 → JPEG → base64（**必须** `WFBase64LineBreakMode: None`，否则 JSON 非法）→ 文本拼请求体 → POST → 文字里含 `"error"` 就弹「没成功」并停止（**新版快捷指令取不存在的键会直接报错**，所以先查文字）→ choices→第一项→message.content→转字典 → 选单（顶部 summary）→ 拷贝 → 通知。
- 密钥用导入问题 `WFWorkflowImportQuestions`（ActionIndex 1 的 gettext），文件里不带密钥。
- Mac 实测：`node tools/build_shortcut.mjs --test-url http://localhost:8790/api/chat/completions` 生成 `tests/shortcut/高情商回复测试.shortcut`（不问密钥、走 dev_server、最后「输出」不弹选单）→ 用户在 Mac 点「添加」（本机不给 osascript 辅助访问，自动点不了）→ `shortcuts run <ID> -i tests/sample_chat.png -o /tmp/x`（输出是目录，每条一个文件）。`touch tests/.force_wrong_key` 让 dev_server 用错密钥测报错分支。
- 改了 `PRINCIPLES` / `SHORTCUT_PROMPT` 要重新跑 build_shortcut.mjs 再发布；手机上要删掉旧的快捷指令重新导入才生效。

## 接口事实（2026-12-19 查官方文档）
- `https://api.deepseek.com/chat/completions` 允许浏览器跨域直接调（实测 OPTIONS 返回 `access-control-allow-origin`）。
- 模型 `deepseek-flash`（V4.1-Flash，能看图）和 `deepseek-v4-pro`（看不了图）。思考模式默认开，要用 `thinking: {type: "disabled"}` 关。
- 价格（每百万 token，高峰）：flash 入 2 / 出 8 元，pro 入 9 / 出 27 元；工作日 9-12、14-18 以外半价。

## 规矩
- 改了 `app/` 任何文件，发布前必须跑 `python3 tools/stamp_version.py`，否则手机一直用旧版。
- 测试：`npm test`（9 项逻辑测试）；真接口：`DEEPSEEK_API_KEY=… node tests/real_api.mjs tests/sample_chat.png`（约 1~2 分钱）。
- 界面测试：`DEEPSEEK_API_KEY=… python3 tests/dev_server.py 8790` 起本机服务（伺服 app/ 并把 `/api/*` 转发到 DeepSeek、换成真密钥），浏览器里设置→高级→接口地址填 `http://localhost:8790/api`，密钥随便填 `sk-` 开头的；填 `sk-wrongwrongwrong` 可测「密钥不对」。390×844 和桌面各点一遍。
- 代码里不放任何密钥；用户密钥只存在浏览器 `hq.key`。
- 提示词红线：不 PUA、不操控、不替用户编经历；她拒绝时只给体面收住的回复。

## 放在外面的东西
- 无。（本机测试借用 `~/Desktop/拓客工作台/自媒体视频/config.json` 里的 DeepSeek 密钥，只在命令行环境变量里用，不写进本项目。）

## 升级雷达
> 全局升级雷达每周一 9:30 读这一节，查新版本和更强的同类，只出周报不改代码。格式见 `~/Desktop/升级雷达/使用说明.md`。
- 现在用：纯静态 PWA（原生 ES 模块）+ DeepSeek API（deepseek-flash，JSON Output + 图像理解）+ iOS 快捷指令（程序生成 plist + `shortcuts sign`）
- 搜同类：AI 聊天回复助手；高情商回复 生成器；chat reply suggestion screenshot
- 盯仓库：electrikmilk/cherri（快捷指令编程语言，v3.0.0 于 2026-12-18 发布，满 2 周后可考虑改用它生成快捷指令）
- 盯包：无
- 解释器：浏览器（无 Node 运行时依赖；测试用 node 22）
