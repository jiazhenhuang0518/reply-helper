// 「设置」页：DeepSeek 密钥、关于我、回复质量、隐私
import { MODELS, DEFAULT_BASE, chat } from "../ai.js";
import { esc, $, term, intro, honest, toast } from "../ui.js";

export function renderSettings(app, sec) {
  const st = app.store;
  const pf = st.prefs;
  const has = !!st.key;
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

    <div class="card" id="wechat">
      <h3>📱 在微信里直接用（iPhone）</h3>
      <p class="small">装好后，在微信聊天界面<b>敲两下手机背面</b>，就会弹出「读懂她」和 3 条回复，点一条自动复制，不用切到这个网页。用的是 iPhone 自带的${term("快捷指令")}。</p>
      <ol class="steps">
        <li>用 iPhone 的 <b>Safari</b> 打开本页，点下面「下载快捷指令」→ 打开 →「添加快捷指令」，按提示粘贴你的 DeepSeek 密钥。</li>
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
    ${honest(["按标价估算：flash 每条回复约 ¥0.002~0.01，开「想得更细」约贵 3~5 倍；工作日 9-12 点、14-18 点之外半价。", "密钥存在浏览器里，别在公用电脑上填。", "快捷指令版看的是整屏截图，屏幕上别的内容也会一起发给 DeepSeek；它不用档案和聊天记忆，想要更贴她的回复用网页版。", "快捷指令版只能在 iPhone 上用；网页和快捷指令的密钥要各填一次。"])}`;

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
