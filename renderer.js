// 分栏底色 - 左栏 / 中栏 / 右栏 的底色、字体颜色、图标颜色控制（HSB 数值）
// 设置入口：QQ 设置 → 插件设置 → 分栏底色

const api = window.columnColor;
const HEX = /^[0-9a-fA-F]{6}$/;

function item(enabled, h, s, b) {
  return { enabled: !!enabled, h, s, b };
}

const DEFAULTS = {
  left: {
    bg: item(false, 0, 0, 95),
    icon: item(false, 0, 0, 0),
  },
  middle: {
    bg: item(false, 0, 0, 100),
    text: {
      name: item(false, 0, 0, 0),
      summary: item(false, 0, 0, 60),
      time: item(false, 0, 0, 60),
      selected: item(false, 0, 0, 100),
      memberCount: item(false, 0, 0, 50),
      contactTitle: item(false, 0, 0, 0),
      contactCount: item(false, 0, 0, 50),
      contactName: item(false, 0, 0, 0),
      tabSelected: item(false, 204, 100, 100),
      tabNormal: item(false, 0, 0, 50),
      search: item(false, 0, 0, 60),
    },
    icon: item(false, 0, 0, 60),
  },
  right: {
    bg: item(false, 0, 0, 95),
    text: {
      title: item(false, 0, 0, 0),
      received: item(false, 0, 0, 0),
      sent: item(false, 0, 0, 100),
      secondary: item(false, 0, 0, 60),
      tag: item(false, 24, 75, 100),
      input: item(false, 0, 0, 0),
      placeholder: item(false, 0, 0, 60),
    },
    icon: item(false, 0, 0, 0),
  },
};

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function normalizeItem(source, def) {
  const src = source && typeof source === "object" ? source : {};
  return {
    enabled: !!src.enabled,
    h: clampNumber(src.h, 0, 360, def.h),
    s: clampNumber(src.s, 0, 100, def.s),
    b: clampNumber(src.b, 0, 100, def.b),
  };
}

function rgbToHsb(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : (d / max) * 100;
  return { h: Math.round(h) % 360, s: Math.round(s), b: Math.round(max * 100) };
}

function hexToHsb(hex) {
  const m = new RegExp("^#?([0-9a-fA-F]{6})$").exec(String(hex || "").trim());
  if (!m) return null;
  const num = parseInt(m[1], 16);
  return rgbToHsb((num >> 16) & 255, (num >> 8) & 255, num & 255);
}

function hsbToRgb(h, s, b) {
  let hh = Number(h) % 360;
  if (hh < 0) hh += 360;
  if (hh === 360) hh = 0;
  const ss = Math.min(100, Math.max(0, Number(s))) / 100;
  const bb = Math.min(100, Math.max(0, Number(b))) / 100;
  const c = bb * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = bb - c;
  let r = 0;
  let g = 0;
  let bl = 0;
  if (hh < 60) [r, g, bl] = [c, x, 0];
  else if (hh < 120) [r, g, bl] = [x, c, 0];
  else if (hh < 180) [r, g, bl] = [0, c, x];
  else if (hh < 240) [r, g, bl] = [0, x, c];
  else if (hh < 300) [r, g, bl] = [x, 0, c];
  else [r, g, bl] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((bl + m) * 255),
  };
}

function hsbToHex(it) {
  const rgb = hsbToRgb(it.h, it.s, it.b);
  const to2 = (n) => n.toString(16).padStart(2, "0");
  return "#" + to2(rgb.r) + to2(rgb.g) + to2(rgb.b);
}

function normalize(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const col of ["left", "middle", "right"]) {
    const colSrc = src[col] && typeof src[col] === "object" ? src[col] : {};
    const colOut = {};
    let bgSrc = colSrc.bg;
    if (!bgSrc && colSrc.color) {
      const hsb = hexToHsb(colSrc.color);
      if (hsb) bgSrc = { enabled: !!colSrc.enabled, h: hsb.h, s: hsb.s, b: hsb.b };
    }
    colOut.bg = normalizeItem(bgSrc, DEFAULTS[col].bg);
    colOut.icon = normalizeItem(colSrc.icon, DEFAULTS[col].icon);
    if (DEFAULTS[col].text) {
      colOut.text = {};
      const textSrc = colSrc.text && typeof colSrc.text === "object" ? colSrc.text : {};
      for (const role of Object.keys(DEFAULTS[col].text)) {
        colOut.text[role] = normalizeItem(textSrc[role], DEFAULTS[col].text[role]);
      }
    }
    out[col] = colOut;
  }
  return out;
}

let config = normalize(api ? await api.getConfig().catch(() => null) : null);
let ui = null;
let saveTimer = null;

function getItemFrom(root, path) {
  const parts = path.split(".");
  let cur = root;
  for (const p of parts) {
    if (!cur || typeof cur !== "object") return null;
    cur = cur[p];
  }
  return cur;
}

const ROLE_CSS = {
  "left.bg": (c) => `
.sidebar,
.sidebar-nav {
  background-color: ${c} !important;
}
.sidebar .sidebar-wrapper,
.sidebar .sidebar__upper,
.sidebar .sidebar__lower,
.sidebar .sidebar__nav,
.sidebar .func-menu.sidebar__menu {
  background-color: transparent !important;
}
`,
  "left.icon": (c) => `
.sidebar .q-icon,
.sidebar .q-svg-icon,
.sidebar .icon-item,
.sidebar .qq-logo,
.sidebar .qq-logo svg,
.sidebar svg {
  color: ${c} !important;
}
.sidebar .tab-item-img-mask {
  background-color: ${c} !important;
}
`,
  "middle.bg": (c) => `
.two-col-layout__aside {
  background-color: ${c} !important;
}
.two-col-layout__aside > div:not(.resize-handler),
.two-col-layout__aside .recent-contact,
.two-col-layout__aside .list-toggler,
.two-col-layout__aside .recent-contact-list,
.two-col-layout__aside .viewport-list,
.two-col-layout__aside .viewport-list__inner,
.two-col-layout__aside .contact,
.two-col-layout__aside .tab-header,
.two-col-layout__aside .contact-list,
.two-col-layout__aside .tab-content,
.two-col-layout__aside .tab-content__container {
  background-color: transparent !important;
}
`,
  "middle.text.name": (c) => `
.two-col-layout__aside .recent-contact-item:not(.recent-contact-item--selected) .item__content .main-info .text-ellipsis,
.two-col-layout__aside .recent-contact-item:not(.recent-contact-item--selected) .item__content .main-info .text-ellipsis span {
  color: ${c} !important;
}
`,
  "middle.text.summary": (c) => `
.two-col-layout__aside .recent-contact-item:not(.recent-contact-item--selected) .item__summary,
.two-col-layout__aside .recent-contact-item:not(.recent-contact-item--selected) .summary-main {
  color: ${c} !important;
}
`,
  "middle.text.time": (c) => `
.two-col-layout__aside .recent-contact-item:not(.recent-contact-item--selected) .secondary-info {
  color: ${c} !important;
}
`,
  "middle.text.selected": (c) => `
.two-col-layout__aside .recent-contact-item--selected .item__content .main-info .text-ellipsis,
.two-col-layout__aside .recent-contact-item--selected .item__content .main-info .text-ellipsis span,
.two-col-layout__aside .recent-contact-item--selected .member-count,
.two-col-layout__aside .recent-contact-item--selected .item__summary,
.two-col-layout__aside .recent-contact-item--selected .summary-main,
.two-col-layout__aside .recent-contact-item--selected .secondary-info {
  color: ${c} !important;
}
`,
  "middle.text.memberCount": (c) => `
.two-col-layout__aside .recent-contact-item:not(.recent-contact-item--selected) .member-count {
  color: ${c} !important;
}
`,
  "middle.text.contactTitle": (c) => `
.two-col-layout__aside .catalog-title,
.two-col-layout__aside .notify-option,
.two-col-layout__aside .notify-option span,
.two-col-layout__aside .contact-management-entrance .q-button__slot-warp {
  color: ${c} !important;
}
`,
  "middle.text.contactCount": (c) => `
.two-col-layout__aside .catalog-count {
  color: ${c} !important;
}
`,
  "middle.text.contactName": (c) => `
.two-col-layout__aside .contact-list .text-ellipsis:not(.catalog-title),
.two-col-layout__aside .contact-list .text-ellipsis:not(.catalog-title) span {
  color: ${c} !important;
}
`,
  "middle.text.tabSelected": (c) => `
.two-col-layout__aside .radio-tab__item--selected,
.two-col-layout__aside .radio-tab__item--selected span {
  color: ${c} !important;
}
`,
  "middle.text.tabNormal": (c) => `
.two-col-layout__aside .radio-tab__item:not(.radio-tab__item--selected),
.two-col-layout__aside .radio-tab__item:not(.radio-tab__item--selected) span {
  color: ${c} !important;
}
`,
  "middle.text.search": (c) => `
.two-col-layout__aside .search-input input,
.two-col-layout__aside .search-input .q-input__inner {
  color: ${c} !important;
}
.two-col-layout__aside .search-input input::placeholder {
  color: ${c} !important;
  opacity: 1 !important;
}
`,
  "middle.icon": (c) => `
.two-col-layout__aside .q-icon,
.two-col-layout__aside .q-svg-icon,
.two-col-layout__aside .top-bar__adder,
.two-col-layout__aside .contact-adder-btn,
.two-col-layout__aside .option-arrow,
.two-col-layout__aside .contact-management-entrance .btn-icon {
  color: ${c} !important;
}
.two-col-layout__aside .avatar .q-icon {
  color: #ffffff !important;
}
`,
  "right.bg": (c) => `
.two-col-layout__main {
  background-color: ${c} !important;
}
.tab-container {
  background-color: ${c} !important;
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
`,
  "right.text.title": (c) => `
.two-col-layout__main .chat-header__contact-name,
.two-col-layout__main .chat-header__contact-name .text-ellipsis,
.two-col-layout__main .chat-header__contact-name .text-ellipsis span {
  color: ${c} !important;
}
`,
  "right.text.received": (c) => `
.two-col-layout__main .msg-content-container.container--others .text-normal,
.two-col-layout__main .msg-content-container.container--others .text-element {
  color: ${c} !important;
}
`,
  "right.text.sent": (c) => `
.two-col-layout__main .msg-content-container.container--self .text-normal,
.two-col-layout__main .msg-content-container.container--self .text-element {
  color: ${c} !important;
}
`,
  "right.text.secondary": (c) => `
.two-col-layout__main .babble,
.two-col-layout__main .message__timestamp,
.two-col-layout__main .user-name .text-ellipsis,
.two-col-layout__main .reply-info .text-ellipsis {
  color: ${c} !important;
}
`,
  "right.text.tag": (c) => `
.two-col-layout__main .group-member-label .title {
  color: ${c} !important;
}
`,
  "right.text.input": (c) => `
.two-col-layout__main .chat-input-area .ck-content,
.two-col-layout__main .chat-input-area .ck-content p {
  color: ${c} !important;
}
`,
  "right.text.placeholder": (c) => `
.two-col-layout__main .chat-input-area .ck-content.ck-placeholder::before,
.two-col-layout__main .chat-input-area .ck-placeholder::before,
.two-col-layout__main .chat-input-area [data-placeholder]::before {
  color: ${c} !important;
  opacity: 1 !important;
}
`,
  "right.icon": (c) => `
.two-col-layout__main .chat-header .bar-icon,
.two-col-layout__main .chat-header .icon-item,
.two-col-layout__main .chat-header .q-icon,
.two-col-layout__main .chat-header .q-svg-icon,
.two-col-layout__main .chat-header svg,
.two-col-layout__main .chat-func-bar .bar-icon,
.two-col-layout__main .chat-func-bar .icon-item,
.two-col-layout__main .chat-func-bar .q-icon,
.two-col-layout__main .chat-func-bar .q-svg-icon,
.two-col-layout__main .chat-func-bar svg,
.two-col-layout__main .chat-func-bar .lite-tools-q-icon {
  color: ${c} !important;
}
`,
};

const GROUPS = [
  {
    col: "left",
    title: "左栏",
    subtitle: "最左侧竖栏（QQ 标志、头像、消息 / 联系人图标区）",
    groups: [
      { title: "底色", items: [{ path: "left.bg", name: "底色", desc: "左栏背景颜色" }] },
      { title: "字体颜色", note: "左栏目前没有文字，无需设置字体颜色", items: [] },
      { title: "图标颜色", items: [{ path: "left.icon", name: "图标颜色", desc: "导航图标、底部功能图标与 QQ 标志（选中图标一起生效）" }] },
    ],
  },
  {
    col: "middle",
    title: "中栏",
    subtitle: "会话列表 / 联系人列表所在的一列",
    groups: [
      { title: "底色", items: [{ path: "middle.bg", name: "底色", desc: "中栏背景颜色" }] },
      {
        title: "字体颜色",
        items: [
          { path: "middle.text.name", name: "会话名称", desc: "会话列表中的昵称 / 群名" },
          { path: "middle.text.summary", name: "消息摘要", desc: "会话列表中的最新消息预览" },
          { path: "middle.text.time", name: "时间", desc: "会话右侧的时间显示" },
          { path: "middle.text.selected", name: "选中会话文字", desc: "被选中的会话（蓝色高亮行）内的文字，包含名称 / 摘要 / 时间" },
          { path: "middle.text.memberCount", name: "群人数", desc: "群名后面的 “(3)” 人数" },
          { path: "middle.text.contactTitle", name: "联系人标题", desc: "联系人页的分组标题与通知标题" },
          { path: "middle.text.contactCount", name: "联系人数量", desc: "联系人分组后面的数量" },
          { path: "middle.text.contactName", name: "联系人名称", desc: "联系人列表中好友 / 设备 / 条目的名称" },
          { path: "middle.text.tabSelected", name: "标签 · 选中", desc: "好友 / 群聊 选中项的文字" },
          { path: "middle.text.tabNormal", name: "标签 · 未选中", desc: "好友 / 群聊 未选中项的文字" },
          { path: "middle.text.search", name: "搜索框文字", desc: "搜索框输入文字与 “搜索” 提示" },
        ],
      },
      { title: "图标颜色", items: [{ path: "middle.icon", name: "图标颜色", desc: "搜索、添加、通知箭头等图标" }] },
    ],
  },
  {
    col: "right",
    title: "右栏",
    subtitle: "右侧聊天窗口与消息区域",
    groups: [
      { title: "底色", items: [{ path: "right.bg", name: "底色", desc: "右栏背景颜色" }] },
      {
        title: "字体颜色",
        items: [
          { path: "right.text.title", name: "聊天标题", desc: "右侧顶部聊天名称" },
          { path: "right.text.received", name: "接收消息文字", desc: "对方消息气泡里的文字" },
          { path: "right.text.sent", name: "发送消息文字", desc: "自己消息气泡里的文字" },
          { path: "right.text.secondary", name: "次要文字", desc: "时间、昵称、引用等灰色小字" },
          { path: "right.text.tag", name: "群头衔", desc: "群主 / 管理员等头衔标签文字" },
          { path: "right.text.input", name: "输入框文字", desc: "聊天输入框里的文字" },
          { path: "right.text.placeholder", name: "输入框提示文字", desc: "输入框为空时的提示文字" },
        ],
      },
      { title: "图标颜色", items: [{ path: "right.icon", name: "图标颜色", desc: "顶部功能图标与输入框工具栏图标" }] },
    ],
  },
];

function buildCss(cfg) {
  const parts = [];
  for (const path of Object.keys(ROLE_CSS)) {
    const it = getItemFrom(cfg, path);
    if (it && it.enabled) parts.push(ROLE_CSS[path](hsbToHex(it)));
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

function settingsCss() {
  return `
.cc-settings {
  --cc-border: rgba(128, 128, 128, 0.24);
  --cc-border-soft: rgba(128, 128, 128, 0.16);
  --cc-panel: rgba(128, 128, 128, 0.06);
  --cc-hover: rgba(128, 128, 128, 0.14);
  padding: 24px 28px 48px;
  max-width: 860px;
  font-size: 14px;
  color: inherit;
  box-sizing: border-box;
  user-select: none;
}
.cc-settings * { box-sizing: border-box; }
.cc-head h2 { margin: 0 0 6px; font-size: 20px; font-weight: 600; }
.cc-head p { margin: 0 0 18px; font-size: 13px; line-height: 1.6; opacity: 0.62; }
.cc-preview {
  display: flex;
  height: 104px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--cc-border);
  margin-bottom: 20px;
  user-select: none;
}
.cc-pv-col { transition: background-color 0.16s ease; overflow: hidden; }
.cc-pv-left { flex: 0 0 62px; display: flex; flex-direction: column; align-items: center; gap: 8px; padding-top: 12px; }
.cc-pv-logo { font-size: 12px; font-weight: 700; letter-spacing: 0.5px; }
.cc-pv-dot { width: 24px; height: 24px; border-radius: 7px; background: currentColor; opacity: 0.92; }
.cc-pv-dot--ring { background: transparent; border: 2px solid currentColor; }
.cc-pv-middle { flex: 0 0 200px; border-left: 1px solid var(--cc-border); border-right: 1px solid var(--cc-border); padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.cc-pv-line { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cc-pv-name { font-size: 13px; font-weight: 500; }
.cc-pv-time { font-size: 10px; }
.cc-pv-sub { font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 5px; }
.cc-pv-right { flex: 1 1 auto; padding: 8px 12px; display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
.cc-pv-title { font-size: 13px; font-weight: 600; margin-bottom: 2px; }
.cc-pv-bubble { font-size: 11px; padding: 2px 8px; border-radius: 6px; line-height: 1.4; }
.cc-pv-bubble.other { background: rgba(255, 255, 255, 0.92); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06); }
.cc-pv-bubble.self { background: #0099ff; align-self: flex-end; }
.cc-pv-secondary { font-size: 10px; align-self: center; }
.cc-card {
  border: 1px solid var(--cc-border);
  border-radius: 14px;
  padding: 16px 18px 14px;
  margin-bottom: 16px;
  background: var(--cc-panel);
}
.cc-card-title { font-size: 17px; font-weight: 600; margin-bottom: 2px; }
.cc-card-desc { font-size: 12px; opacity: 0.55; margin-bottom: 12px; }
.cc-group { margin-top: 10px; }
.cc-group-title {
  font-size: 12px;
  font-weight: 600;
  opacity: 0.55;
  letter-spacing: 0.5px;
  margin-bottom: 6px;
}
.cc-group-note { font-size: 12px; opacity: 0.45; padding: 2px 0 4px; }
.cc-items { display: flex; flex-direction: column; gap: 8px; }
.cc-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--cc-border-soft);
  background: rgba(128, 128, 128, 0.04);
  transition: border-color 0.16s ease, background-color 0.16s ease;
}
.cc-item.is-active {
  border-color: color-mix(in srgb, var(--c) 55%, rgba(128, 128, 128, 0.3));
  background: color-mix(in srgb, var(--c) 8%, rgba(128, 128, 128, 0.04));
}
.cc-swatch {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: 9px;
  flex: 0 0 auto;
  border: 1px solid var(--cc-border);
  box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.28);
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
.cc-item-info { flex: 1 1 150px; min-width: 0; }
.cc-item-name { font-size: 14px; font-weight: 600; margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cc-item-desc { font-size: 11px; opacity: 0.5; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cc-hsb { display: flex; align-items: center; gap: 5px; flex: 0 0 auto; }
.cc-num {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 32px;
  padding: 0 5px;
  border-radius: 8px;
  border: 1px solid var(--cc-border);
  background: rgba(255, 255, 255, 0.04);
}
.cc-num:focus-within { border-color: rgba(0, 153, 255, 0.65); }
.cc-num span { font-size: 10px; font-weight: 700; opacity: 0.45; }
.cc-num input {
  width: 34px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 13px;
  text-align: right;
  outline: none;
  padding: 0;
  font-family: ui-monospace, Consolas, "Courier New", monospace;
  user-select: text;
  -moz-appearance: textfield;
}
.cc-num input::-webkit-outer-spin-button,
.cc-num input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.cc-num i { font-style: normal; font-size: 10px; opacity: 0.4; width: 8px; text-align: left; }
.cc-switch {
  position: relative;
  width: 42px;
  height: 24px;
  flex: 0 0 auto;
  cursor: pointer;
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
.cc-footer { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-top: 18px; flex-wrap: wrap; }
.cc-tip { font-size: 12px; line-height: 1.6; opacity: 0.5; flex: 1 1 260px; }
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
@media (max-width: 620px) {
  .cc-item { flex-wrap: wrap; }
  .cc-item-info { flex: 1 1 120px; }
  .cc-hsb { order: 3; width: 100%; justify-content: flex-end; }
}
`;
}

function itemRowHtml(item) {
  const it = getItemFrom(config, item.path);
  const hex = hsbToHex(it);
  return `
    <div class="cc-item${it.enabled ? " is-active" : ""}" data-path="${item.path}" style="--c:${hex}">
      <label class="cc-swatch" title="点击打开系统取色器" style="background:${hex}">
        <input type="color" data-role="native" value="${hex}" aria-label="${item.name}取色器">
      </label>
      <div class="cc-item-info">
        <div class="cc-item-name">${item.name}</div>
        <div class="cc-item-desc">${item.desc}</div>
      </div>
      <div class="cc-hsb">
        <label class="cc-num"><span>H</span><input type="number" data-role="h" min="0" max="360" step="1" value="${it.h}" aria-label="${item.name}色相 H"><i>°</i></label>
        <label class="cc-num"><span>S</span><input type="number" data-role="s" min="0" max="100" step="1" value="${it.s}" aria-label="${item.name}饱和度 S"><i>%</i></label>
        <label class="cc-num"><span>B</span><input type="number" data-role="b" min="0" max="100" step="1" value="${it.b}" aria-label="${item.name}亮度 B"><i>%</i></label>
      </div>
      <label class="cc-switch" title="启用 / 关闭">
        <input type="checkbox" data-role="toggle" ${it.enabled ? "checked" : ""}>
        <span class="cc-slider"></span>
      </label>
    </div>`;
}

function previewHtml() {
  return `
    <div class="cc-preview" aria-hidden="true">
      <div class="cc-pv-left cc-pv-col" data-pv="leftBg">
        <div class="cc-pv-logo" data-pv="leftIcon">QQ</div>
        <div class="cc-pv-dot" data-pv="leftIcon"></div>
        <div class="cc-pv-dot cc-pv-dot--ring" data-pv="leftIcon"></div>
      </div>
      <div class="cc-pv-middle cc-pv-col" data-pv="middleBg">
        <div class="cc-pv-line"><span class="cc-pv-name" data-pv="midName">会话名称</span><span class="cc-pv-time" data-pv="midTime">12:34</span></div>
        <div class="cc-pv-sub" data-pv="midSummary">消息摘要预览文字</div>
        <div class="cc-pv-line"><span class="cc-pv-name" data-pv="midName">群聊名称</span></div>
        <div class="cc-pv-sub" data-pv="midSummary">另一条消息摘要</div>
      </div>
      <div class="cc-pv-right cc-pv-col" data-pv="rightBg">
        <div class="cc-pv-title" data-pv="rightTitle">聊天标题</div>
        <div class="cc-pv-bubble other" data-pv="rightReceived">对方消息文字</div>
        <div class="cc-pv-bubble self" data-pv="rightSent">我的消息文字</div>
        <div class="cc-pv-secondary" data-pv="rightSecondary">18:20</div>
      </div>
    </div>`;
}

function settingsHtml() {
  const cards = GROUPS.map((col) => `
    <section class="cc-card">
      <div class="cc-card-title">${col.title}</div>
      <div class="cc-card-desc">${col.subtitle}</div>
      ${col.groups.map((group) => `
        <div class="cc-group">
          <div class="cc-group-title">${group.title}</div>
          ${group.note ? `<div class="cc-group-note">${group.note}</div>` : ""}
          ${group.items.length ? `<div class="cc-items">${group.items.map(itemRowHtml).join("")}</div>` : ""}
        </div>`).join("")}
    </section>`).join("");
  return `
    <div class="cc-settings">
      <div class="cc-head">
        <h2>分栏底色</h2>
        <p>左栏、中栏、右栏分别设置底色、字体颜色与图标颜色。颜色数值使用 HSB（H 0–360，S / B 0–100），修改后会立即同步到 QQ 主窗口并自动保存。</p>
      </div>
      ${previewHtml()}
      ${cards}
      <div class="cc-footer">
        <span class="cc-tip">每一行右侧开关打开后才会覆盖 QQ 默认颜色，关闭后恢复默认；点击色块也可以用系统取色器选色。</span>
        <button class="cc-reset" type="button">还原为 QQ 默认</button>
      </div>
    </div>`;
}

function effectiveColor(path, fallback) {
  const it = getItemFrom(config, path);
  return it && it.enabled ? hsbToHex(it) : fallback;
}

function updatePreview() {
  if (!ui) return;
  const setColor = (key, value) => (ui.pv[key] || []).forEach((el) => { el.style.color = value; });
  const setBg = (key, value) => (ui.pv[key] || []).forEach((el) => { el.style.backgroundColor = value; });
  setBg("leftBg", effectiveColor("left.bg", "#f2f2f2"));
  setColor("leftIcon", effectiveColor("left.icon", "#000000"));
  setBg("middleBg", effectiveColor("middle.bg", "#ffffff"));
  setColor("midName", effectiveColor("middle.text.name", "#000000"));
  setColor("midSummary", effectiveColor("middle.text.summary", "#999999"));
  setColor("midTime", effectiveColor("middle.text.time", "#999999"));
  setBg("rightBg", effectiveColor("right.bg", "#f2f2f2"));
  setColor("rightTitle", effectiveColor("right.text.title", "#000000"));
  setColor("rightReceived", effectiveColor("right.text.received", "#000000"));
  setColor("rightSent", effectiveColor("right.text.sent", "#ffffff"));
  setColor("rightSecondary", effectiveColor("right.text.secondary", "#999999"));
}

function syncRow(path, skipField) {
  if (!ui) return;
  const rec = ui.rows.get(path);
  if (!rec) return;
  const it = getItemFrom(config, path);
  if (!it) return;
  const hex = hsbToHex(it);
  rec.row.style.setProperty("--c", hex);
  rec.swatch.style.backgroundColor = hex;
  rec.native.value = hex;
  rec.toggle.checked = it.enabled;
  rec.row.classList.toggle("is-active", it.enabled);
  for (const field of ["h", "s", "b"]) {
    const input = rec[field];
    const focused = document.activeElement === input;
    if (focused || field === skipField) continue;
    input.value = String(it[field]);
  }
}

function updateSettingsView() {
  if (!ui) return;
  for (const path of ui.rows.keys()) syncRow(path);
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
  const rows = new Map();
  const pv = {};
  root.querySelectorAll("[data-pv]").forEach((el) => {
    if (!pv[el.dataset.pv]) pv[el.dataset.pv] = [];
    pv[el.dataset.pv].push(el);
  });
  root.querySelectorAll(".cc-item").forEach((rowEl) => {
    const path = rowEl.dataset.path;
    const rec = {
      row: rowEl,
      swatch: rowEl.querySelector(".cc-swatch"),
      native: rowEl.querySelector('[data-role="native"]'),
      h: rowEl.querySelector('[data-role="h"]'),
      s: rowEl.querySelector('[data-role="s"]'),
      b: rowEl.querySelector('[data-role="b"]'),
      toggle: rowEl.querySelector('[data-role="toggle"]'),
    };
    rows.set(path, rec);
  });
  ui = { root, rows, pv };

  for (const [path, rec] of rows) {
    const get = () => getItemFrom(config, path);
    const setColor = (h, s, b) => {
      const it = get();
      it.h = h;
      it.s = s;
      it.b = b;
      if (!it.enabled) {
        it.enabled = true;
        rec.toggle.checked = true;
      }
      applyStyle();
      syncRow(path);
      updatePreview();
      scheduleSave();
    };

    rec.toggle.addEventListener("change", () => {
      const it = get();
      it.enabled = rec.toggle.checked;
      applyStyle();
      syncRow(path);
      updatePreview();
      flushSave();
    });

    rec.native.addEventListener("input", () => {
      const hsb = hexToHsb(rec.native.value);
      if (hsb) setColor(hsb.h, hsb.s, hsb.b);
    });
    rec.native.addEventListener("change", () => {
      const hsb = hexToHsb(rec.native.value);
      if (hsb) {
        const it = get();
        it.h = hsb.h;
        it.s = hsb.s;
        it.b = hsb.b;
        it.enabled = true;
        applyStyle();
        syncRow(path);
        updatePreview();
        flushSave();
      }
    });

    for (const field of ["h", "s", "b"]) {
      const input = rec[field];
      const max = field === "h" ? 360 : 100;
      input.addEventListener("input", () => {
        if (input.value.trim() === "") return;
        const n = Number(input.value);
        if (!Number.isFinite(n)) return;
        const clamped = Math.min(max, Math.max(0, Math.round(n)));
        const it = get();
        it[field] = clamped;
        if (!it.enabled) {
          it.enabled = true;
          rec.toggle.checked = true;
        }
        applyStyle();
        syncRow(path, field);
        updatePreview();
        scheduleSave();
      });
      input.addEventListener("blur", () => syncRow(path));
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") input.blur();
      });
    }
  }

  root.querySelector(".cc-reset").addEventListener("click", () => {
    config = normalize(null);
    applyStyle();
    updateSettingsView();
    flushSave();
  });

  updateSettingsView();
}

export function onSettingWindowCreated(view) {
  renderSettings(view);
}