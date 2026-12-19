// 界面小工具：转义、弹出层、提示、术语按钮、复制
import { TERMS } from "./glossary.js";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export const term = (name, label = name) =>
  `<button type="button" class="term" data-term="${esc(name)}">${esc(label)}</button>`;
export const intro = (html) => `<p class="intro">${html}</p>`;
export const honest = (items) =>
  `<details class="honest"><summary>老实说</summary><ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul></details>`;

let openSheet = null;
export function sheet(html, { onClose } = {}) {
  if (openSheet) openSheet.close();
  const wrap = document.createElement("div");
  wrap.className = "sheet-wrap";
  wrap.innerHTML = `<div class="sheet" role="dialog"><button type="button" class="sheet-x" data-close aria-label="关闭">×</button>${html}</div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("show"));
  const api = {
    el: wrap.querySelector(".sheet"),
    close() {
      if (!wrap.isConnected) return;
      wrap.remove();
      if (openSheet === api) openSheet = null;
      if (onClose) onClose();
    },
  };
  wrap.addEventListener("click", (e) => {
    if (e.target === wrap || e.target.closest("[data-close]")) api.close();
  });
  openSheet = api;
  return api;
}

export function showTerm(name) {
  const t = TERMS[name];
  if (!t) return;
  sheet(`<h3>${esc(name)}</h3><p>${esc(t[0])}</p><p class="where">📍 在哪里看：${esc(t[1])}</p>`);
}

let toastTimer = null;
export function toast(msg) {
  let el = $("#toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

export async function copyText(text) {
  try {
    // 有的浏览器权限框不弹也不报错，会一直挂着，所以限时
    await Promise.race([
      navigator.clipboard.writeText(text),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 1500)),
    ]);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    ta.remove();
    return ok;
  }
}

export function fmtAgo(t) {
  if (!t) return "";
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "刚刚";
  if (s < 3600) return Math.round(s / 60) + " 分钟前";
  if (s < 86400) return Math.round(s / 3600) + " 小时前";
  return Math.round(s / 86400) + " 天前";
}
