// 入口：装配页面、导航、顶部「正在回谁」、全局点击（术语 / 跳页）和粘贴截图
import { Store } from "./store.js";
import { DEFAULT_BASE } from "./ai.js";
import { esc, $, sheet, showTerm, toast } from "./ui.js";
import { renderReply } from "./pages/reply.js";
import { renderProfiles, editProfile } from "./pages/profiles.js";
import { renderSettings } from "./pages/settings.js";

const PAGES = {
  reply: ["💬", "回她", renderReply],
  profiles: ["🗂", "档案", renderProfiles],
  settings: ["⚙️", "设置", renderSettings],
};

const store = new Store();
const app = {
  store,
  tab: sessionStorage.getItem("hq.tab") || "reply",
  onPaste: null,
  aiOpts() {
    const p = store.prefs;
    return { key: store.key, base: p.base || DEFAULT_BASE, model: p.model, think: !!p.think };
  },
  go(tab) {
    app.tab = PAGES[tab] ? tab : "reply";
    sessionStorage.setItem("hq.tab", app.tab);
    app.render();
    window.scrollTo(0, 0);
  },
  render() {
    app.onPaste = null;
    const sec = document.createElement("section");
    sec.className = "page";
    $("#main").replaceChildren(sec);
    PAGES[app.tab][2](app, sec);
    renderChrome();
  },
};

function renderChrome() {
  $("#nav").innerHTML = Object.entries(PAGES)
    .map(([k, [ic, label]]) => `<button type="button" class="${app.tab === k ? "on" : ""}" data-tab="${k}"><span class="ni">${ic}</span><span class="nl">${label}</span></button>`)
    .join("");
  $("#who").innerHTML = `💬 ${esc(store.active.name || "她")} <span class="caret">▼</span>`;
}

function whoSheet() {
  const act = store.active;
  const sh = sheet(`<h3>现在在回谁？</h3>
    <div class="who-list">${store.profiles.map((p) => `<button type="button" class="${p.id === act.id ? "on" : ""}" data-pick="${p.id}">${esc(p.name || "她")}${p.stage ? ` <small>${esc(p.stage)}</small>` : ""}</button>`).join("")}</div>
    <div class="row gap"><button type="button" class="ghost sm" id="w_add">＋ 加一个人</button><button type="button" class="ghost sm" id="w_edit">改 ${esc(act.name || "她")} 的档案</button></div>`);
  sh.el.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => {
    store.setActive(b.dataset.pick);
    sh.close();
    toast("现在回：" + (store.active.name || "她"));
    app.render();
  }));
  sh.el.querySelector("#w_add").addEventListener("click", () => editProfile(app, { name: "", how: "", stage: "", likes: "", notes: "" }, () => app.render()));
  sh.el.querySelector("#w_edit").addEventListener("click", () => editProfile(app, store.active, () => app.render()));
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-term]");
  if (t) { e.preventDefault(); e.stopPropagation(); return showTerm(t.dataset.term); }
  const tab = e.target.closest("[data-tab]");
  if (tab) return app.go(tab.dataset.tab);
  const go = e.target.closest("[data-go]");
  if (go) {
    app.go(go.dataset.go);
    const a = go.dataset.anchor && document.getElementById(go.dataset.anchor);
    if (a) a.scrollIntoView({ block: "start" });
    return;
  }
  if (e.target.closest("#who")) return whoSheet();
}, true);

document.addEventListener("paste", (e) => {
  const fs = [...(e.clipboardData?.files || [])];
  if (app.onPaste && fs.some((f) => f.type.startsWith("image/"))) {
    e.preventDefault();
    app.onPaste(fs);
  }
});

app.render();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
