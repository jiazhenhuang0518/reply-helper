// 「设置」页：DeepSeek 密钥、关于我、回复质量、隐私
import { MODELS, DEFAULT_BASE, chat, chatJson } from "../ai.js";
import { esc, $, term, intro, honest, toast, sheet, copyText } from "../ui.js";
import { VOICE_PROMPT, OCR_PROMPT, parseVoiceSamples, normalizeVoice, shortcutVoice, splitOcr } from "../core.js";
import { fileToSlices } from "../image.js";

export function renderSettings(app, sec) {
  const st = app.store;
  const pf = st.prefs;
  const has = !!st.key;
  const v = pf.voice || {};
  const vHas = !!(v.card || parseVoiceSamples(v.raw).length);
  sec.innerHTML = `
    ${intro("填一次就记住，以后直接用。")}
    <div class="card">
      <h3>DeepSeek ${term("API 密钥")} ${has ? `<span class="tag on">已填</span>` : `<span class="tag warn">还没填</span>`}</h3>
      <ol class="steps">
        <li>打开 <a href="https://platform.deepseek.com/" target="_blank" rel="noopener">platform.deepseek.com</a>，用手机号登录</li>
        <li>「充值」里充 10 元（一条回复约 1 分钱）</li>
        <li>左边「API keys」→「创建 API key」→ 复制 <code>sk-</code> 开头那一串</li>
        <li>粘到下面，点「保存并测试」</li>
      </ol>
      <input type="password" id="key" autocomplete="off" placeholder="${has ? "已保存（为了安全不显示），要换就粘新的" : "sk-……"}">
      <div class="row gap">
        <button type="button" class="primary" id="saveKey">保存并测试</button>
        ${has ? `<button type="button" class="ghost sm" id="test">测试一下</button><button type="button" class="ghost sm" id="rmKey">删掉密钥</button>` : ""}
      </div>
      <div id="keyMsg" class="small"></div>
    </div>

    <div class="card" id="voice">
      <h3>🗣️ ${term("我的口吻")} <span id="vtag">${vHas ? `<span class="tag on">已设</span>` : `<span class="tag warn">没设</span>`}</span></h3>
      <p class="small">贴 20~50 条<b>你自己</b>平时真发过的微信（跟谁聊的都行），AI 就照你的说法写回复，读起来像你本人打的字。设一次，回谁都用它。</p>
      <textarea id="vraw" rows="6" placeholder="一行一条，比如：&#10;哈哈哈哈 笑死&#10;害 我也刚下班&#10;走 周六整一顿&#10;（带「她：」「对方：」开头的行会自动跳过）">${esc(v.raw || "")}</textarea>
      <div class="row gap">
        <button type="button" class="ghost sm" id="vshot">📷 从聊天截图里挑我说的</button>
        <input type="file" id="vfile" accept="image/*" multiple hidden>
        <span class="muted small" id="vtip"></span>
      </div>
      <button type="button" class="primary" id="vsum">${v.card ? "重新总结我的口吻" : "让 AI 总结我的口吻"}</button>
      <div id="vbox"></div>
    </div>

    <div class="card" id="wechat">
      <h3>📱 在微信里直接用（iPhone）</h3>
      <p class="small">装好后，在微信聊天界面<b>敲两下手机背面</b>，就会弹出「读懂她」和 3 条回复，点一条自动复制，不用切到这个网页。用的是 iPhone 自带的${term("快捷指令")}。</p>
      <ol class="steps">
        <li>用 iPhone 的 <b>Safari</b> 打开本页，点下面「下载快捷指令」→ 打开 →「添加快捷指令」，按提示粘贴你的 DeepSeek 密钥；第 2 个问题「我的口吻」可以留空，或者先在上面点「复制给快捷指令」再粘进去。</li>
        <li>打开 iPhone 设置 → 辅助功能 → 触控 → ${term("轻点背面")} → 轻点两下 → 选「高情商回复」。</li>
        <li>在微信聊天界面敲两下背面。第一次会问能不能截屏、能不能连接 api.deepseek.com，都选「始终允许」。</li>
        <li>点一条回复 → 回到输入框长按「粘贴」，改成你的口气再发。</li>
      </ol>
      <a class="btnlike primary" href="shortcut/高情商回复.shortcut" download="高情商回复.shortcut">下载快捷指令</a>
      <p class="muted small">也可以在相册里把聊天截图「分享」→「高情商回复」。在电脑上的话，把下载的文件 AirDrop 到手机也行。</p>
    </div>
    <div class="card">
      <h3>关于我（可选）</h3>
      <p class="muted small">你的职业、爱好、最近在干嘛。AI 只会用这里写的事，不会替你编经历。</p>
      <textarea id="me" rows="3" placeholder="比如：健身教练，10 年运动康复经验，喜欢爬山和做饭，最近在学英语">${esc(pf.me)}</textarea>
    </div>

    <div class="card">
      <h3>回复质量</h3>
      <label class="lbl" for="model">用哪个模型</label>
      <select id="model">${Object.entries(MODELS).map(([k, v]) => `<option value="${k}"${pf.model === k ? " selected" : ""}>${k}：${v}</option>`).join("")}</select>
      <label class="check"><input type="checkbox" id="think"${pf.think ? " checked" : ""}> 想得更细（${term("思考模式")}，慢 10~30 秒，贵几倍）</label>
      <details class="more"><summary>高级</summary>
        <label class="lbl" for="base">接口地址（一般不用改）</label>
        <input type="text" id="base" value="${esc(pf.base)}" placeholder="${DEFAULT_BASE}">
      </details>
    </div>

    <div class="card">
      <h3>隐私</h3>
      <p class="small">她的消息和截图会发给 DeepSeek 生成回复。密钥、档案、聊天记忆只存在<b>这台设备的浏览器</b>里，不上传到别处，别的设备看不到。</p>
      <button type="button" class="ghost sm danger" id="wipe">清空这台设备上的全部数据</button>
    </div>
    ${honest(["按标价估算：flash 每条回复约 ¥0.002~0.01，开「想得更细」约贵 3~5 倍；工作日 9-12 点、14-18 点之外半价。", "密钥存在浏览器里，别在公用电脑上填。", "快捷指令版看的是整屏截图，屏幕上别的内容也会一起发给 DeepSeek；它不用档案和聊天记忆，想要更贴她的回复用网页版。", "快捷指令版只能在 iPhone 上用；网页和快捷指令的密钥要各填一次。", "口吻样本会和她的消息一起发给 DeepSeek，样本里别留电话、地址这类隐私。样本越多、越是平时随手发的，学得越像；只贴几条正经话，学出来也会很正经。"])}`;

  const msg = $("#keyMsg", sec);
  async function test() {
    msg.textContent = "正在测试…";
    msg.className = "small muted";
    try {
      await chat({ ...app.aiOpts(), think: false, maxTokens: 20, messages: [{ role: "user", content: "只回复 json：{\"ok\":1}" }] });
      msg.textContent = "✅ 能用了！去「回她」试试";
      msg.className = "small okc";
      return true;
    } catch (e) {
      msg.textContent = "❌ " + e.message;
      msg.className = "small badc";
      return false;
    }
  }
  $("#saveKey", sec).addEventListener("click", async () => {
    const v = $("#key", sec).value.trim();
    if (!v && !st.key) { toast("先粘贴密钥"); return; }
    if (v) {
      if (!/^sk-[\w-]{10,}$/.test(v)) { msg.textContent = "❌ 看起来不像 DeepSeek 密钥（应该是 sk- 开头的一长串）"; msg.className = "small badc"; return; }
      st.key = v;
    }
    if (await test()) setTimeout(() => app.render(), 900);
  });
  const t = $("#test", sec);
  if (t) t.addEventListener("click", test);
  const rm = $("#rmKey", sec);
  if (rm) rm.addEventListener("click", () => {
    if (!confirm("删掉保存的密钥？")) return;
    st.key = "";
    app.render();
  });
  // ---------- 我的口吻 ----------
  const vraw = $("#vraw", sec), vtip = $("#vtip", sec), vbox = $("#vbox", sec), vsum = $("#vsum", sec);
  const vnow = () => st.prefs.voice || {};
  function vcount() {
    const n = parseVoiceSamples(vraw.value).length;
    vtip.textContent = n ? `认出 ${n} 条你说的话${n < 15 ? "，建议 20 条以上" : ""}` : "";
  }
  function vrender() {
    const cur = vnow();
    $("#vtag", sec).innerHTML = cur.card || parseVoiceSamples(cur.raw).length ? `<span class="tag on">已设</span>` : `<span class="tag warn">没设</span>`;
    if (!cur.card) { vbox.innerHTML = ""; return; }
    const stale = !(cur.examples || []).length;
    vbox.innerHTML = `
      <label class="lbl" for="vcard">${term("口吻卡")}（可以直接改）</label>
      <textarea id="vcard" rows="4">${esc(cur.card)}</textarea>
      <p class="muted small">${stale ? "样本改过了，点上面「重新总结」更准；现在先用最近的原话当例句。" : `还会带上你的 ${cur.examples.length} 条原话当例句。`}</p>
      <div class="row gap">
        <button type="button" class="ghost sm" id="vcopy">📱 复制给快捷指令</button>
        <button type="button" class="ghost sm danger" id="vclear">清空口吻</button>
      </div>`;
    $("#vcard", vbox).addEventListener("change", (e) => { st.setVoice({ card: e.target.value.trim() }); toast("已保存"); });
    $("#vcopy", vbox).addEventListener("click", async () => {
      const s = shortcutVoice(vnow());
      const ok = await copyText(s);
      sheet(`<h3>${ok ? "已复制口吻" : "复制失败"}（${s.length} 字）</h3>
        ${ok ? "" : `<textarea rows="4" readonly>${esc(s)}</textarea><p class="small">长按上面全选复制。</p>`}
        <ol class="steps">
          <li><b>还没装快捷指令</b>：导入时第 2 个问题「我的口吻」，粘这段。</li>
          <li><b>已经装了</b>：打开「快捷指令」App → 长按「高情商回复」→「编辑」→ 找到写着「↓ 下面是我的口吻」的那一栏下面的文本框 → 全选删掉 → 粘贴 → 完成。</li>
        </ol>
        <p class="muted small">网页里改了口吻，快捷指令不会自动跟着变，要再复制粘一次。</p>`);
    });
    $("#vclear", vbox).addEventListener("click", () => {
      if (!confirm("清空口吻样本和口吻卡？")) return;
      st.setPref("voice", null);
      app.render();
      $("#voice")?.scrollIntoView({ block: "start" });
    });
  }
  vcount();
  vrender();
  vraw.addEventListener("input", vcount);
  vraw.addEventListener("change", () => {
    st.setVoice({ raw: vraw.value.trim(), examples: [] });
    vrender();
    toast("已保存");
  });
  vsum.addEventListener("click", async () => {
    const samples = parseVoiceSamples(vraw.value);
    if (samples.length < 5) { toast("至少贴 5 条你自己发过的话"); vraw.focus(); return; }
    if (!st.key) { toast("先在上面填 DeepSeek 密钥"); return; }
    st.setVoice({ raw: vraw.value.trim() });
    vsum.disabled = true;
    vsum.textContent = "AI 正在琢磨你的说话习惯…";
    try {
      const { obj } = await chatJson({ ...app.aiOpts(), think: false, messages: [{ role: "system", content: VOICE_PROMPT }, { role: "user", content: samples.join("\n") }] });
      st.setVoice(normalizeVoice(obj, samples));
      vrender();
      toast("口吻设好了，去「回她」试试");
    } catch (e) {
      toast(e.message);
    } finally {
      vsum.disabled = false;
      vsum.textContent = vnow().card ? "重新总结我的口吻" : "让 AI 总结我的口吻";
    }
  });
  const vfile = $("#vfile", sec);
  $("#vshot", sec).addEventListener("click", () => vfile.click());
  vfile.addEventListener("change", async () => {
    const imgs = [...vfile.files].filter((f) => f.type.startsWith("image/"));
    vfile.value = "";
    if (!imgs.length) return;
    if (!st.key) { toast("先在上面填 DeepSeek 密钥"); return; }
    if (st.prefs.model !== "deepseek-flash") { toast("看截图要用 deepseek-flash 模型，在下面「回复质量」换一下"); return; }
    vtip.textContent = "正在看截图…";
    try {
      const urls = [];
      for (const f of imgs.slice(0, 6)) urls.push(...(await fileToSlices(f)));
      const { obj } = await chatJson({
        ...app.aiOpts(), think: false, maxTokens: 3000,
        messages: [{ role: "user", content: [{ type: "text", text: OCR_PROMPT }, ...urls.map((url) => ({ type: "image_url", image_url: { url } }))] }],
      });
      const mine = splitOcr(obj).all.filter((m) => m.who === "我" && !/^\[.*\]$/.test(m.text)).map((m) => m.text);
      if (!mine.length) throw new Error("截图里没认出你发的消息（右边的气泡）");
      const before = parseVoiceSamples(vraw.value).length;
      vraw.value = [vraw.value.trim(), ...mine].filter(Boolean).join("\n");
      st.setVoice({ raw: vraw.value.trim(), examples: [] });
      vcount();
      vrender();
      toast(`加了 ${parseVoiceSamples(vraw.value).length - before} 条你说的话`);
    } catch (e) {
      vtip.textContent = "识别失败";
      toast(e.message);
    }
  });
  $("#me", sec).addEventListener("change", (e) => { st.setPref("me", e.target.value.trim()); toast("已保存"); });
  $("#model", sec).addEventListener("change", (e) => { st.setPref("model", e.target.value); toast("已切换"); });
  $("#think", sec).addEventListener("change", (e) => { st.setPref("think", e.target.checked); toast(e.target.checked ? "已开：想得更细" : "已关"); });
  $("#base", sec).addEventListener("change", (e) => { st.setPref("base", e.target.value.trim()); toast("已保存"); });
  $("#wipe", sec).addEventListener("click", () => {
    if (!confirm("清空密钥、全部档案和聊天记忆？清了找不回来。")) return;
    st.wipe();
    location.reload();
  });
}
