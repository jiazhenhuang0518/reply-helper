// 「回她」页：粘贴她的话 / 截图识别 → 读懂她 + 3 条回复，点一下复制并记进聊天记忆
import { buildReplyMessages, parseChatLines, chatToText, splitOcr, normalizeReply, voiceText, OCR_PROMPT, MEMORY_SEND } from "../core.js";
import { chatJson, costYuan } from "../ai.js";
import { fileToSlices } from "../image.js";
import { esc, $, $$, term, intro, honest, toast, copyText, fmtAgo } from "../ui.js";

const GOALS = ["约她出来", "让她多聊几句", "化解尴尬", "道个歉", "表达关心"];
let draftOwner = "";
const draft = {
  get: (k) => sessionStorage.getItem(`hq.d.${draftOwner}.${k}`) || "",
  set: (k, v) => sessionStorage.setItem(`hq.d.${draftOwner}.${k}`, v),
};

function setupCard() {
  return `<div class="card setup">
    <h3>第一步：填 DeepSeek 密钥（只要一次）</h3>
    <p>这个工具用 DeepSeek 的 AI 来写回复，需要你自己的 ${term("API 密钥")}。一条回复大约 <b>1 分钱</b>，充 10 元能用很久。</p>
    <button type="button" class="primary big" data-go="settings">去填密钥</button>
  </div>`;
}

function dots(n) {
  return `<span class="dots" aria-label="${n} / 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
}

function resultHtml(res, meta = {}) {
  const r = res.read;
  return `
    <div class="card read">
      <h3>🧠 读懂她</h3>
      ${r.mood ? `<div class="kv"><span>情绪</span><span>${esc(r.mood)}</span></div>` : ""}
      ${r.interest ? `<div class="kv"><span>${term("兴趣度")}</span><span>${dots(r.interest)} ${r.interestWhy ? `<small>${esc(r.interestWhy)}</small>` : ""}</span></div>` : ""}
      ${r.subtext ? `<div class="kv"><span>${term("潜台词")}</span><span>${esc(r.subtext)}</span></div>` : ""}
      ${r.avoid.length ? `<div class="avoid"><b>别这样回</b><ul>${r.avoid.map((x) => `<li>${esc(x.replace(/^别这样回[:：]?/, ""))}</li>`).join("")}</ul></div>` : ""}
    </div>
    ${res.replies.map((x, i) => `
      <div class="card reply" data-i="${i}">
        <div class="row between"><span class="style s${i}">${i === 2 && /推进/.test(x.style) ? term("推进一步", x.style) : esc(x.style)}</span>
          <button type="button" class="primary sm" data-copy="${i}">复制</button></div>
        <div class="rtext">${esc(x.text)}</div>
        ${x.why ? `<div class="why">💡 ${esc(x.why)}</div>` : ""}
      </div>`).join("")}
    ${res.next ? `<div class="card next"><b>👣 下一步：</b>${esc(res.next)}</div>` : ""}
    <div class="row gap">
      <button type="button" class="ghost" id="again">🔄 换一批</button>
      <span class="muted small">${meta.ago ? "上次的结果 · " + esc(meta.ago) : ""}${meta.cost != null ? `这次约 ¥${meta.cost.toFixed(3)} · 用了 ${meta.secs} 秒` : ""}</span>
    </div>`;
}

export function renderReply(app, sec) {
  const st = app.store;
  const p = st.active;
  draftOwner = p.id;
  if (!st.key) {
    sec.innerHTML = intro("把她发的消息粘进来，AI 先帮你读懂她，再给 3 条不同风格的回复，点一下就复制。") + setupCard() +
      honest(["她的消息会发给 DeepSeek 来生成回复；你的档案和聊天记忆只存在这台设备里。"]);
    return;
  }
  const memN = (p.chat || []).length;
  sec.innerHTML = `
    ${intro(`正在回 <b>${esc(p.name || "她")}</b>。把她发的消息粘进来（或传聊天截图），AI 先读懂她，再给 3 条回复。`)}
    <button type="button" class="ghost sm wx" data-go="settings" data-anchor="wechat">📱 想在微信里敲两下背面就出回复？</button>
    <label class="lbl" for="her">她刚发的</label>
    <textarea id="her" rows="3" placeholder="比如：今天加班到好晚，累死了😩">${esc(draft.get("her"))}</textarea>
    <div class="row gap">
      <button type="button" class="ghost" id="shot">📷 ${term("截图识别")}</button>
      <input type="file" id="file" accept="image/*" multiple hidden>
      <span class="muted small" id="shotTip">电脑上也能直接粘贴截图</span>
    </div>
    <details class="more" id="more"${draft.get("ctx") || draft.get("goal") ? " open" : ""}>
      <summary>更多（可选）：前面聊了啥 · 我想达到</summary>
      <label class="lbl" for="ctx">前面聊了啥 <span class="muted small">一行一条，「她：」「我：」开头；不填就用${term("聊天记忆")}里最近 ${Math.min(memN, MEMORY_SEND)} 条</span></label>
      <textarea id="ctx" rows="4" placeholder="她：周末干嘛了&#10;我：去爬山了，腿废了">${esc(draft.get("ctx"))}</textarea>
      <label class="lbl" for="goal">我这次想达到</label>
      <input type="text" id="goal" value="${esc(draft.get("goal"))}" placeholder="比如：想约她周六吃饭">
      <div class="seg small">${GOALS.map((g) => `<button type="button" data-goal="${esc(g)}">${esc(g)}</button>`).join("")}</div>
    </details>
    <button type="button" class="primary big" id="go">帮我回</button>
    ${voiceText(st.prefs.voice) ? `<p class="muted small center">🗣️ 照${term("我的口吻", "你的口吻")}写</p>` : `<button type="button" class="ghost sm wx" data-go="settings" data-anchor="voice">🗣️ 想让回复更像你本人说话？设一下「我的口吻」</button>`}
    <div id="out"></div>
    ${honest([
      "AI 只看得到你给的这几句话和档案，看不到她的表情和语气，「读懂她」是猜测，别全信。",
      "回复是参考稿。在「设置 → 我的口吻」贴上你平时发的消息，AI 会照你的说法写，见面时反差小很多；发之前还是顺手改成你此刻想说的。",
      "真诚比技巧重要：她明确拒绝或不舒服时，AI 会建议收住，别硬追。",
      "她的消息会发给 DeepSeek 生成回复；档案、聊天记忆、密钥只存在这台设备的浏览器里。",
    ])}`;

  const her = $("#her", sec), ctx = $("#ctx", sec), goal = $("#goal", sec), out = $("#out", sec), go = $("#go", sec);
  her.addEventListener("input", () => draft.set("her", her.value));
  ctx.addEventListener("input", () => draft.set("ctx", ctx.value));
  goal.addEventListener("input", () => draft.set("goal", goal.value));
  $$("[data-goal]", sec).forEach((b) => b.addEventListener("click", () => {
    goal.value = b.dataset.goal;
    draft.set("goal", goal.value);
  }));

  let current = null; // {res, tag}
  function show(res, meta) {
    current = { res, tag: "g" + Date.now().toString(36) };
    out.innerHTML = resultHtml(res, meta);
    $("#again", out).addEventListener("click", () => generate());
    $$("[data-copy]", out).forEach((b) => b.addEventListener("click", async () => {
      const x = current.res.replies[+b.dataset.copy];
      st.rememberMine(p.id, x.text, current.tag);
      $$(".reply", out).forEach((c) => c.classList.toggle("picked", c.dataset.i === b.dataset.copy));
      const ok = await copyText(x.text);
      toast(ok ? `已复制，去微信粘贴发给${p.name || "她"}吧` : "复制失败，长按文字手动复制");
    }));
  }

  if (p.last && p.last.res && (!her.value.trim() || her.value.trim() === p.last.her)) {
    try { show(normalizeReply(p.last.res), { ago: fmtAgo(p.last.t) + `，她说：「${p.last.her.slice(0, 20)}${p.last.her.length > 20 ? "…" : ""}」` }); } catch {}
  }

  async function generate() {
    const text = her.value.trim();
    if (!text) { toast("先把她发的消息粘进来"); her.focus(); return; }
    const pasted = parseChatLines(ctx.value);
    const t0 = Date.now();
    go.disabled = true;
    go.textContent = st.prefs.think ? "AI 正在仔细想…（10~30 秒）" : "AI 正在想…";
    out.innerHTML = `<div class="card muted center">正在读她的话、写回复…</div>`;
    try {
      const { obj, usage } = await chatJson({
        ...app.aiOpts(),
        messages: buildReplyMessages({ profile: p, me: st.prefs.me, voice: st.prefs.voice, memory: p.chat, pasted, her: text, goal: goal.value }),
      });
      const res = normalizeReply(obj);
      st.remember(p.id, [...pasted, ...parseChatLines(text).map((m) => ({ ...m, who: "她" }))]);
      st.updateProfile(p.id, { last: { her: text, res, t: Date.now() } });
      show(res, { cost: costYuan(usage, st.prefs.model), secs: ((Date.now() - t0) / 1000).toFixed(1) });
      out.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      out.innerHTML = `<div class="card bad">😵 ${esc(e.message)}</div>`;
    } finally {
      go.disabled = false;
      go.textContent = "帮我回";
    }
  }
  go.addEventListener("click", generate);

  async function ocr(files) {
    const imgs = [...files].filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    if (st.prefs.model !== "deepseek-flash") { toast("截图识别要用 deepseek-flash 模型，去「设置」换一下"); return; }
    const tip = $("#shotTip", sec);
    tip.textContent = "正在看截图…";
    try {
      const urls = [];
      for (const f of imgs.slice(0, 4)) urls.push(...(await fileToSlices(f)));
      const { obj } = await chatJson({
        ...app.aiOpts(),
        think: false,
        maxTokens: 3000,
        messages: [{ role: "user", content: [{ type: "text", text: OCR_PROMPT }, ...urls.map((url) => ({ type: "image_url", image_url: { url } }))] }],
      });
      const r = splitOcr(obj);
      if (!r.all.length) throw new Error("没认出聊天内容，换一张清楚点的截图");
      her.value = r.her;
      ctx.value = chatToText(r.context);
      draft.set("her", her.value);
      draft.set("ctx", ctx.value);
      if (r.context.length) $("#more", sec).open = true;
      tip.textContent = `认出 ${r.all.length} 条，检查一下左右有没有分错`;
      toast(r.lastIsMe ? "截图最后一条是你发的，她还没回，可以先等等" : `认出 ${r.all.length} 条消息，检查一下再点「帮我回」`);
    } catch (e) {
      tip.textContent = "识别失败";
      toast(e.message);
    }
  }
  const file = $("#file", sec);
  $("#shot", sec).addEventListener("click", (e) => { if (!e.target.closest("[data-term]")) file.click(); });
  file.addEventListener("change", () => { ocr(file.files); file.value = ""; });
  app.onPaste = (fs) => ocr(fs);
}
