// 分栏底色 - 分别控制 QQ 左栏 / 中栏 / 右栏的背景底色
// 设置入口：QQ 设置 → 插件设置 → 分栏底色

const api = window.columnColor;
const KEYS = ["left", "middle", "right"];
const HEX = /^#[0-9a-fA-F]{6}$/;
const DEFAULTS = {
  left: { enabled: false, color: "#f2f2f2" },
  middle: { enabled: false, color: "#ffffff" },
  right: { enabled: false, color: "#f2f2f2" },
};
const META = {
  left: { name: "左栏", desc: "最左侧竖栏（QQ 图标、头像、消息/联系人图标区）" },
  middle: { name: "中栏", desc: "会话列表 / 联系人列表所在的一列" },
  right: { name: "右栏", desc: "右侧聊天窗口与消息区域" },
};

function normalize(raw) {
  const out = {};
  for (const key of KEYS) {
    const src = raw && raw[key] ? raw[key] : {};
    const color = typeof src.color === "string" && HEX.test(src.color.trim()) ? src.color.trim().toLowerCase() : DEFAULTS[key].color;
    out[key] = { enabled: !!src.enabled, color };
  }
  return out;
}

let config = normalize(api ? await api.getConfig().catch(() => null) : null);
let ui = null;
let saveTimer = null;

function buildCss(cfg) {
  const parts = [];
  if (cfg.left.enabled) {
    parts.push(`
.sidebar,
.sidebar-nav {
  background-color: ${cfg.left.color} !important;
}
.sidebar .sidebar-wrapper,
.sidebar .sidebar__upper,
.sidebar .sidebar__lower,
.sidebar .sidebar__nav,
.sidebar .func-menu.sidebar__menu {
  background-color: transparent !important;
}
`);
  }
  if (cfg.middle.enabled) {
    parts.push(`
.two-col-layout__aside {
  background-color: ${cfg.middle.color} !important;
}
.two-col-layout__aside > div:not(.resize-handler),
.two-col-layout__aside .recent-contact,
.two-col-layout__aside .list-toggler,
.two-col-layout__aside .recent-contact-list,
.two-col-layout__aside .viewport-list,
.two-col-layout__aside .viewport-list__inner,
.two-col-layout__aside .contact,
.two-col-layout__aside .tab-header,
.two-col-layout__aside .contact-list {
  background-color: transparent !important;
}
`);
  }
  if (cfg.right.enabled) {
    parts.push(`
.two-col-layout__main {
  background-color: ${cfg.right.color} !important;
}
.tab-container {
  background-color: ${cfg.right.color} !important;
}
.two-col-layout__main .aio,
.two-col-layout__main .group-panel,
.two-col-layout__main .group-chat,
.two-col-layout__main .chat-msg-area,
.two-col-layout__main .chat-input-area,
.two-col-layout__main .chat-header,
.two-col-layout__main .empty-panel {
  background-color: transparent !important;
}
`);
  }
  return parts.join("\n");
}

function applyStyle() {
  if (!document.head) return;
  let style = document.getElementById("column-color-style");
  if (!style) {
    style = document.createElement("style");
    style.id = "column-color-style";
    document.head.appendChild(style);
  }
  style.textContent = buildCss(config);
}

applyStyle();

if (api && api.onUpdate) {
  api.onUpdate((next) => {
    // 本窗口有尚未发出的本地改动时，忽略旧广播，避免回弹覆盖正在调的颜色
    if (saveTimer !== null) return;
    config = normalize(next);
    applyStyle();
    updateSettingsView();
  });
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 80);
}

function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!api || !api.setConfig) return;
  try {
    const result = api.setConfig(JSON.parse(JSON.stringify(config)));
    if (result && typeof result.catch === "function") {
      result.catch((error) => console.warn("[分栏底色] 保存失败", error));
    }
  } catch (error) {
    console.warn("[分栏底色] 保存失败", error);
  }
}

function save() {
  applyStyle();
  flushSave();
}

function settingsCss() {
  return `
.cc-settings {
  --cc-border: rgba(128, 128, 128, 0.24);
  --cc-panel: rgba(128, 128, 128, 0.08);
  --cc-hover: rgba(128, 128, 128, 0.14);
  padding: 24px 28px 40px;
  max-width: 760px;
  font-size: 14px;
  color: inherit;
  box-sizing: border-box;
  user-select: none;
}
.cc-settings * { box-sizing: border-box; }
.cc-head h2 { margin: 0 0 6px; font-size: 20px; font-weight: 600; }
.cc-head p { margin: 0 0 20px; font-size: 13px; line-height: 1.6; opacity: 0.6; }
.cc-preview {
  display: flex;
  height: 96px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--cc-border);
  margin-bottom: 22px;
}
.cc-preview-col {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  transition: background-color 0.2s ease;
  font-size: 12px;
  letter-spacing: 2px;
}
.cc-preview-col span {
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.78);
  color: #333;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.cc-preview-left { flex: 0 0 66px; }
.cc-preview-middle { flex: 0 0 190px; border-left: 1px solid var(--cc-border); border-right: 1px solid var(--cc-border); }
.cc-preview-right { flex: 1 1 auto; }
.cc-preview-col.is-off {
  background-color: rgba(128, 128, 128, 0.06);
  background-image: linear-gradient(135deg, rgba(128, 128, 128, 0.12) 25%, transparent 25%, transparent 50%, rgba(128, 128, 128, 0.12) 50%, rgba(128, 128, 128, 0.12) 75%, transparent 75%, transparent);
  background-size: 12px 12px;
}
.cc-preview-col.is-off span { opacity: 0.62; }
.cc-list { display: flex; flex-direction: column; gap: 12px; }
.cc-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 18px;
  border-radius: 12px;
  background: var(--cc-panel);
  border: 1px solid var(--cc-border);
  transition: border-color 0.18s ease;
}
.cc-row.is-active { border-color: rgba(0, 153, 255, 0.55); }
.cc-swatch {
  position: relative;
  width: 46px;
  height: 46px;
  border-radius: 10px;
  flex: 0 0 auto;
  border: 1px solid var(--cc-border);
  box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.32);
  cursor: pointer;
  overflow: hidden;
}
.cc-swatch input[type="color"] {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  border: none;
  padding: 0;
}
.cc-info { flex: 1 1 auto; min-width: 0; }
.cc-name { font-size: 15px; font-weight: 600; margin-bottom: 3px; }
.cc-desc { font-size: 12px; opacity: 0.55; line-height: 1.4; }
.cc-hex {
  width: 96px;
  height: 34px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--cc-border);
  background: transparent;
  color: inherit;
  font-size: 13px;
  font-family: ui-monospace, Consolas, "Courier New", monospace;
  text-transform: uppercase;
  outline: none;
  flex: 0 0 auto;
  user-select: text;
}
.cc-hex:focus { border-color: rgba(0, 153, 255, 0.65); }
.cc-switch {
  position: relative;
  width: 42px;
  height: 24px;
  flex: 0 0 auto;
  cursor: pointer;
  margin-left: 2px;
}
.cc-switch input { position: absolute; opacity: 0; width: 0; height: 0; }
.cc-slider {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  background: rgba(128, 128, 128, 0.35);
  transition: background-color 0.18s ease;
}
.cc-slider::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  transition: transform 0.18s ease;
}
.cc-switch input:checked + .cc-slider { background: #0099ff; }
.cc-switch input:checked + .cc-slider::after { transform: translateX(18px); }
.cc-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 20px;
  flex-wrap: wrap;
}
.cc-tip { font-size: 12px; line-height: 1.6; opacity: 0.5; flex: 1 1 240px; }
.cc-reset {
  height: 34px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid var(--cc-border);
  background: transparent;
  color: inherit;
  font-size: 13px;
  cursor: pointer;
  flex: 0 0 auto;
}
.cc-reset:hover { background: var(--cc-hover); }
@media (max-width: 600px) {
  .cc-row { flex-wrap: wrap; }
  .cc-hex { margin-left: 62px; }
}
`;
}

function settingsHtml() {
  const rows = KEYS.map((key) => {
    const item = config[key];
    const meta = META[key];
    return `
      <div class="cc-row" data-key="${key}">
        <label class="cc-swatch" data-role="swatch" title="点击选择颜色">
          <input type="color" data-role="picker" value="${item.color}">
        </label>
        <div class="cc-info">
          <div class="cc-name">${meta.name}</div>
          <div class="cc-desc">${meta.desc}</div>
        </div>
        <input type="text" class="cc-hex" data-role="hex" value="${item.color.toUpperCase()}" maxlength="7" spellcheck="false" aria-label="${meta.name}颜色值">
        <label class="cc-switch" title="启用 / 关闭">
          <input type="checkbox" data-role="toggle" ${item.enabled ? "checked" : ""}>
          <span class="cc-slider"></span>
        </label>
      </div>`;
  }).join("");
  return `
    <div class="cc-settings">
      <div class="cc-head">
        <h2>分栏底色</h2>
        <p>分别控制 QQ 左栏、中栏、右栏的底色。打开右侧开关后生效，修改颜色会实时同步到 QQ 主窗口。</p>
      </div>
      <div class="cc-preview" aria-hidden="true">
        <div class="cc-preview-col cc-preview-left" data-preview="left"><span>左栏</span></div>
        <div class="cc-preview-col cc-preview-middle" data-preview="middle"><span>中栏</span></div>
        <div class="cc-preview-col cc-preview-right" data-preview="right"><span>右栏</span></div>
      </div>
      <div class="cc-list">${rows}</div>
      <div class="cc-footer">
        <span class="cc-tip">关闭开关后该栏恢复 QQ 默认底色；配置自动保存，重启 QQ 后仍然生效。</span>
        <button class="cc-reset" type="button">还原为 QQ 默认</button>
      </div>
    </div>`;
}

function updatePreview() {
  if (!ui) return;
  for (const key of KEYS) {
    const el = ui.previewCols[key];
    const item = config[key];
    if (item.enabled) {
      el.classList.remove("is-off");
      el.style.backgroundColor = item.color;
    } else {
      el.classList.add("is-off");
      el.style.backgroundColor = "";
    }
  }
}

function updateSettingsView() {
  if (!ui) return;
  for (const key of KEYS) {
    const item = config[key];
    const row = ui.rows[key];
    row.swatch.style.backgroundColor = item.color;
    row.picker.value = item.color;
    if (document.activeElement !== row.hex) row.hex.value = item.color.toUpperCase();
    row.toggle.checked = item.enabled;
    row.row.classList.toggle("is-active", item.enabled);
  }
  updatePreview();
}

function renderSettings(view) {
  const styleId = "column-color-settings-style";
  if (!document.getElementById(styleId)) {
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = settingsCss();
    document.head.appendChild(style);
  }
  view.innerHTML = settingsHtml();
  const root = view.querySelector(".cc-settings");
  const rows = {};
  const previewCols = {};
  root.querySelectorAll("[data-preview]").forEach((el) => {
    previewCols[el.dataset.preview] = el;
  });
  root.querySelectorAll(".cc-row").forEach((rowEl) => {
    const key = rowEl.dataset.key;
    rows[key] = {
      row: rowEl,
      swatch: rowEl.querySelector('[data-role="swatch"]'),
      picker: rowEl.querySelector('[data-role="picker"]'),
      hex: rowEl.querySelector('[data-role="hex"]'),
      toggle: rowEl.querySelector('[data-role="toggle"]'),
    };
  });
  ui = { root, rows, previewCols };

  for (const key of KEYS) {
    const row = rows[key];
    const applyColor = (value, fromHex) => {
      if (!HEX.test(value)) return;
      config[key].color = value.toLowerCase();
      // 选色即自动打开该栏开关，省去再点一次开关
      if (!config[key].enabled) {
        config[key].enabled = true;
        row.toggle.checked = true;
        row.row.classList.add("is-active");
      }
      row.swatch.style.backgroundColor = config[key].color;
      row.picker.value = config[key].color;
      if (!fromHex) row.hex.value = config[key].color.toUpperCase();
      updatePreview();
      applyStyle();
      scheduleSave();
    };

    row.toggle.addEventListener("change", () => {
      config[key].enabled = row.toggle.checked;
      row.row.classList.toggle("is-active", config[key].enabled);
      updatePreview();
      applyStyle();
      flushSave();
    });

    row.picker.addEventListener("input", () => applyColor(row.picker.value, false));
    row.picker.addEventListener("change", () => {
      applyColor(row.picker.value, false);
      flushSave();
    });

    row.hex.addEventListener("input", () => {
      let value = row.hex.value.trim();
      if (!value.startsWith("#")) value = "#" + value;
      if (HEX.test(value)) applyColor(value, true);
    });
    row.hex.addEventListener("blur", () => {
      row.hex.value = config[key].color.toUpperCase();
    });
    row.hex.addEventListener("keydown", (event) => {
      if (event.key === "Enter") row.hex.blur();
    });
  }

  root.querySelector(".cc-reset").addEventListener("click", () => {
    config = normalize(null);
    updateSettingsView();
    applyStyle();
    flushSave();
  });

  updateSettingsView();
}

export function onSettingWindowCreated(view) {
  renderSettings(view);
}