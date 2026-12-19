// 本地存储：档案、聊天记忆、设置都只存在这台设备的浏览器里
import { mergeChat } from "./core.js";

const KEY = "hq.state";
const KKEY = "hq.key";
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export class Store {
  constructor(ls = globalThis.localStorage) {
    this.ls = ls;
    let s = null;
    try { s = JSON.parse(ls.getItem(KEY) || "null"); } catch {}
    this.s = s && typeof s === "object" ? s : {};
    this.s.profiles = Array.isArray(this.s.profiles) ? this.s.profiles : [];
    this.s.prefs = { model: "deepseek-flash", think: false, base: "", me: "", voice: null, ...(this.s.prefs || {}) };
    if (!this.s.profiles.length) this.addProfile({ name: "她" }, false);
    if (!this.profile(this.s.active)) this.s.active = this.s.profiles[0].id;
  }
  save() { this.ls.setItem(KEY, JSON.stringify(this.s)); }

  get key() { return this.ls.getItem(KKEY) || ""; }
  set key(v) { v ? this.ls.setItem(KKEY, v.trim()) : this.ls.removeItem(KKEY); }
  get prefs() { return this.s.prefs; }
  setPref(k, v) { this.s.prefs[k] = v; this.save(); }
  // 我的口吻 {raw, card, examples, t}
  setVoice(patch) { this.s.prefs.voice = { raw: "", card: "", examples: [], ...(this.s.prefs.voice || {}), ...patch, t: Date.now() }; this.save(); }

  get profiles() { return this.s.profiles; }
  profile(id) { return this.s.profiles.find((p) => p.id === id) || null; }
  get active() { return this.profile(this.s.active) || this.s.profiles[0]; }
  setActive(id) { if (this.profile(id)) { this.s.active = id; this.save(); } }

  addProfile(data = {}, save = true) {
    const p = { id: uid(), name: "", how: "", stage: "", likes: "", notes: "", chat: [], last: null, ...data };
    this.s.profiles.push(p);
    if (save) this.save();
    return p;
  }
  updateProfile(id, patch) {
    const p = this.profile(id);
    if (p) { Object.assign(p, patch); this.save(); }
    return p;
  }
  removeProfile(id) {
    this.s.profiles = this.s.profiles.filter((p) => p.id !== id);
    if (!this.s.profiles.length) this.addProfile({ name: "她" }, false);
    if (!this.profile(this.s.active)) this.s.active = this.s.profiles[0].id;
    this.save();
  }
  remember(id, msgs) {
    const p = this.profile(id);
    if (!p) return;
    p.chat = mergeChat(p.chat, msgs);
    this.save();
  }
  // 换一条复制时，把刚才记下的「我」那条替换掉，不重复记
  rememberMine(id, text, replaceTag) {
    const p = this.profile(id);
    if (!p) return;
    const last = p.chat[p.chat.length - 1];
    if (replaceTag && last && last.who === "我" && last.tag === replaceTag) p.chat.pop();
    p.chat.push({ who: "我", text, t: Date.now(), tag: replaceTag || "" });
    p.chat = p.chat.slice(-40);
    this.save();
  }
  forget(id) { const p = this.profile(id); if (p) { p.chat = []; p.last = null; this.save(); } }
  wipe() { this.ls.removeItem(KEY); this.ls.removeItem(KKEY); }
}
