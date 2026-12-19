// 「档案」页：每个人一张卡，填她的情况；看/清聊天记忆；切换现在回谁
import { STAGES } from "../core.js";
import { esc, $, $$, term, intro, honest, toast, sheet, fmtAgo } from "../ui.js";

function form(p) {
  return `
    <h3>${p.name ? "改：" + esc(p.name) : "加一个人"}</h3>
    <label class="lbl">怎么称呼她</label>
    <input type="text" id="f_name" value="${esc(p.name)}" placeholder="比如：小雨">
    <label class="lbl">怎么认识的</label>
    <input type="text" id="f_how" value="${esc(p.how)}" placeholder="比如：健身房认识的，她在练臀">
    <label class="lbl">现在到哪一步</label>
    <div class="seg small" id="f_stage">${STAGES.map((s) => `<button type="button" class="${p.stage === s ? "on" : ""}" data-stage="${esc(s)}">${esc(s)}</button>`).join("")}</div>
    <label class="lbl">她喜欢 / 平时在忙</label>
    <textarea id="f_likes" rows="2" placeholder="比如：爱喝奶茶、养了只猫叫煤球、在考教资">${esc(p.likes)}</textarea>
    <label class="lbl">要注意的</label>
    <textarea id="f_notes" rows="2" placeholder="比如：不喜欢别人秒回、刚分手不久、上次约她说没空">${esc(p.notes)}</textarea>
    <button type="button" class="primary big" id="f_save">保存</button>
    ${p.id ? `
      <h3>${term("聊天记忆")}（${(p.chat || []).length} 条）</h3>
      <div class="mem">${(p.chat || []).slice(-12).map((m) => `<div class="msg ${m.who === "我" ? "me" : ""}"><span>${esc(m.text)}</span></div>`).join("") || `<p class="muted small">还没有。生成回复时会自动记下她说的和你复制走的回复。</p>`}</div>
      <div class="row gap">
        <button type="button" class="ghost sm" id="f_forget">清空聊天记忆</button>
        <button type="button" class="ghost sm danger" id="f_del">删除这个人</button>
      </div>` : ""}`;
}

export function editProfile(app, p, onDone) {
  const st = app.store;
  const draft = { ...p };
  const sh = sheet(form(draft));
  const el = sh.el;
  $$("[data-stage]", el).forEach((b) => b.addEventListener("click", () => {
    draft.stage = draft.stage === b.dataset.stage ? "" : b.dataset.stage;
    $$("[data-stage]", el).forEach((x) => x.classList.toggle("on", x.dataset.stage === draft.stage));
  }));
  $("#f_save", el).addEventListener("click", () => {
    const data = {
      name: $("#f_name", el).value.trim() || "她",
      how: $("#f_how", el).value.trim(),
      stage: draft.stage || "",
      likes: $("#f_likes", el).value.trim(),
      notes: $("#f_notes", el).value.trim(),
    };
    if (p.id) st.updateProfile(p.id, data);
    else st.setActive(st.addProfile(data).id);
    toast("已保存");
    sh.close();
    onDone();
  });
  const fg = $("#f_forget", el);
  if (fg) fg.addEventListener("click", () => {
    if (!confirm(`清空和${p.name || "她"}的聊天记忆？档案会保留。`)) return;
    st.forget(p.id);
    toast("已清空");
    sh.close();
    onDone();
  });
  const del = $("#f_del", el);
  if (del) del.addEventListener("click", () => {
    if (!confirm(`删除「${p.name || "她"}」的档案和聊天记忆？删了找不回来。`)) return;
    st.removeProfile(p.id);
    toast("已删除");
    sh.close();
    onDone();
  });
}

export function renderProfiles(app, sec) {
  const st = app.store;
  const act = st.active;
  sec.innerHTML = `
    ${intro(`填几句她的情况（${term("档案")}），AI 回得更贴她。选中的人每次生成都会自动带上。`)}
    ${st.profiles.map((p) => `
      <div class="card prof ${p.id === act.id ? "on" : ""}">
        <div class="row between">
          <div><b>${esc(p.name || "她")}</b> ${p.stage ? `<span class="tag">${esc(p.stage)}</span>` : ""}
            ${p.id === act.id ? `<span class="tag on">正在回她</span>` : ""}</div>
          <div class="row gap0">
            ${p.id === act.id ? "" : `<button type="button" class="sm" data-use="${p.id}">回她</button>`}
            <button type="button" class="ghost sm" data-edit="${p.id}">改</button>
          </div>
        </div>
        <div class="muted small">${[p.how, p.likes].filter(Boolean).map(esc).join(" · ") || "还没填情况，点「改」补几句"}</div>
        <div class="muted small">记住 ${(p.chat || []).length} 条聊天${p.last ? " · 上次生成 " + fmtAgo(p.last.t) : ""}</div>
      </div>`).join("")}
    <button type="button" class="ghost big" id="add">＋ 再加一个人</button>
    ${honest(["档案和聊天记忆只存在这台设备的浏览器里，换手机、清浏览器数据会没有。", "填的越具体，回复越贴她；但别把她的隐私（住址、电话等）写进来，用不上。"])}`;
  $$("[data-use]", sec).forEach((b) => b.addEventListener("click", () => {
    st.setActive(b.dataset.use);
    toast("现在回：" + (st.active.name || "她"));
    app.go("reply");
  }));
  $$("[data-edit]", sec).forEach((b) => b.addEventListener("click", () => editProfile(app, st.profile(b.dataset.edit), () => app.render())));
  $("#add", sec).addEventListener("click", () => editProfile(app, { name: "", how: "", stage: "", likes: "", notes: "" }, () => app.render()));
}
