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
    selectedBg: item(false, 204, 100, 100),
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
  other: {
    scrollbar: { enabled: false, gap: 6 },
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

// 中栏选中行默认高亮色：由中栏底色派生的同色系浅高亮（不再使用 QQ 默认的蓝色高亮）
function selectedBgHex(it) {
  const b = it.b > 55 ? Math.max(0, it.b - 8) : Math.min(100, it.b + 8);
  const s = Math.min(100, it.s + 5);
  return hsbToHex({ h: it.h, s, b });
}

// 选中行高亮覆盖规则（权重高于 QQ 自带的选中背景 !important）
function selectedRowCss(color) {
  return `
html body .two-col-layout__aside .recent-contact-item.recent-contact-item--selected[class][class],
html body .two-col-layout__aside .recent-contact-item.recent-contact-item--selected[class][class]:hover,
html body .two-col-layout__aside .recent-contact-item.recent-contact-item--selected[class][class] .item__content,
html body .two-col-layout__aside .recent-contact-item.recent-contact-item--selected[class][class] .item__content[class],
html body .two-col-layout__aside .recent-contact-item.recent-contact-item--selected[class][class] .item__content:hover {
  background: ${color} !important;
  background-color: ${color} !important;
  background-image: none !important;
}
`;
}

// 解析右侧颜色输入框：支持 #RRGGBB / RRGGBB / #RGB / rgb(r,g,b) / hsb(h,s,b)
function parseColorInput(raw, allowShort) {
  const str = String(raw || "").trim();
  if (!str) return null;
  let m = /^#?([0-9a-fA-F]{6})$/.exec(str);
  if (m) {
    const num = parseInt(m[1], 16);
    return rgbToHsb((num >> 16) & 255, (num >> 8) & 255, num & 255);
  }
  if (allowShort) {
    m = /^#?([0-9a-fA-F]{3})$/.exec(str);
    if (m) {
      const g = m[1];
      const num = parseInt(g[0] + g[0] + g[1] + g[1] + g[2] + g[2], 16);
      return rgbToHsb((num >> 16) & 255, (num >> 8) & 255, num & 255);
    }
  }
  m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(str);
  if (m) {
    const r = Math.min(255, Number(m[1]));
    const g = Math.min(255, Number(m[2]));
    const b = Math.min(255, Number(m[3]));
    return rgbToHsb(r, g, b);
  }
  m = /^hsb\s*\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(str);
  if (m) {
    return {
      h: Math.min(360, Math.max(0, Math.round(Number(m[1])))),
      s: Math.min(100, Math.max(0, Math.round(Number(m[2])))),
      b: Math.min(100, Math.max(0, Math.round(Number(m[3])))),
    };
  }
  return null;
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
    if (DEFAULTS[col].selectedBg) {
      colOut.selectedBg = normalizeItem(colSrc.selectedBg, DEFAULTS[col].selectedBg);
    }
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
  const otherSrc = src.other && typeof src.other === "object" ? src.other : {};
  const barSrc = otherSrc.scrollbar && typeof otherSrc.scrollbar === "object" ? otherSrc.scrollbar : {};
  out.other = {
    scrollbar: {
      enabled: !!barSrc.enabled,
      gap: clampNumber(barSrc.gap, 0, 24, DEFAULTS.other.scrollbar.gap),
    },
  };
  return out;
}

let config = normalize(api ? await api.getConfig().catch(() => null) : null);
let ui = null;
let saveTimer = null;
let lastSaveAt = 0;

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
  "middle.bg": (c, it) => `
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
${selectedRowCss(selectedBgHex(it))}`,
  "middle.selectedBg": (c) => selectedRowCss(c),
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
      {
        title: "底色",
        items: [
          { path: "middle.bg", name: "底色", desc: "中栏背景颜色" },
          { path: "middle.selectedBg", name: "选中会话底色", desc: "选中会话那一行的背景色（QQ 默认固定为蓝色，可单独指定）" },
        ],
      },
      {
        title: "字体颜色",
        items: [
          { path: "middle.text.name", name: "会话名称", desc: "会话列表中的昵称 / 群名" },
          { path: "middle.text.summary", name: "消息摘要", desc: "会话列表中的最新消息预览" },
          { path: "middle.text.time", name: "时间", desc: "会话右侧的时间显示" },
          { path: "middle.text.selected", name: "选中会话文字", desc: "被选中的会话行内的文字，包含名称 / 摘要 / 时间" },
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
  {
    col: "other",
    title: "其他",
    subtitle: "不影响配色、但会影响整体观感的小细节，作用于所有分栏",
    groups: [
      {
        title: "滚动条",
        items: [
          {
            path: "other.scrollbar",
            kind: "number",
            field: "gap",
            min: 0,
            max: 24,
            name: "滚动条避让边缘",
            desc: "给窗口边缘留出滚动条间距，鼠标划过滚动条时把它加宽 50%",
          },
        ],
      },
    ],
  },
];

// 非颜色类选项（滚动条避让边缘等）单独生成 CSS
function scrollbarCss(it) {
  const gap = clampNumber(it.gap, 0, 24, 6);
  // 聊天栏：QQ 自绘滚动条（.v-scrollbar-*），直接改位置与宽度即可，不占布局
  // 中栏会话列表：原生滚动条无法既留边距又保住圆角，这里把它藏掉，用自绘的 .cc-sb 覆盖层替代
  return `
html body .v-list-area .v-scrollbar-track.v-scrollbar-track,
html body .v-list-area .v-scrollbar-pos.v-scrollbar-pos { right: ${gap}px !important; }
html body .v-list-area .v-scrollbar-thumb.v-scrollbar-thumb {
  width: 9px !important;
  right: 0 !important;
  border-radius: 4.5px !important;
  transition: width 0.16s ease, border-radius 0.16s ease, opacity 0.3s ease !important;
}
html body .v-list-area .v-scrollbar-track.v-scrollbar-track:hover .v-scrollbar-thumb.v-scrollbar-thumb,
html body .v-list-area .v-scrollbar-pos.v-scrollbar-pos:hover .v-scrollbar-thumb.v-scrollbar-thumb {
  width: 13.5px !important;
  border-radius: 6.75px !important;
}
html body .recent-contact-list::-webkit-scrollbar { width: 0 !important; height: 0 !important; }
.cc-sb {
  position: fixed;
  top: 0;
  right: 0;
  width: 24px;
  z-index: 2147483000;
  pointer-events: none;
  display: none;
  opacity: 0;
  transition: opacity 0.18s ease;
}
.cc-sb.is-on { opacity: 1; }
.cc-sb__thumb {
  position: absolute;
  right: ${gap}px;
  width: 9px;
  min-height: 28px;
  border-radius: 4.5px;
  background: rgba(0, 0, 0, 0.26);
  pointer-events: auto;
  transition: width 0.14s ease, border-radius 0.14s ease, background 0.14s ease;
}
.cc-sb__thumb:hover { width: 13.5px; border-radius: 6.75px; background: rgba(0, 0, 0, 0.4); }
.cc-sb__thumb.is-drag { width: 13.5px; border-radius: 6.75px; background: rgba(0, 0, 0, 0.4); }
`;
}

// 中栏自绘滚动条：把原生滚动条隐藏后同步一个固定定位的滑块（不占布局、圆角不会被压扁）
const sb = { enabled: false, root: null, thumb: null, target: null, drag: null, lastScroll: 0, timer: 0, raf: 0 };

function sbCreate() {
  if (sb.root && sb.root.isConnected) return;
  const root = document.createElement("div");
  root.className = "cc-sb";
  const thumb = document.createElement("div");
  thumb.className = "cc-sb__thumb";
  root.appendChild(thumb);
  (document.body || document.documentElement).appendChild(root);
  thumb.addEventListener("pointerdown", sbDown);
  sb.root = root;
  sb.thumb = thumb;
}

function sbTarget() {
  const el = document.querySelector(".recent-contact-list");
  if (el && el.__ccSb !== true) {
    el.__ccSb = true;
    el.addEventListener("scroll", sbScroll, { passive: true });
  }
  return el;
}

function sbScroll() {
  sb.lastScroll = Date.now();
  if (sb.raf) return;
  sb.raf = requestAnimationFrame(() => {
    sb.raf = 0;
    sbUpdate();
  });
}

function sbHide(why) {
  if (!sb.root) return;
  sb.root.style.display = "none";
  sb.root.dataset.ccWhy = why;
}

function sbUpdate() {
  const el = sb.target;
  if (!sb.enabled || !el || !el.isConnected || !sb.root) {
    sbHide("noel");
    return;
  }
  const rect = el.getBoundingClientRect();
  const sh = el.scrollHeight;
  const ch = el.clientHeight;
  if (rect.height < 40 || ch < 40 || sh - ch < 4) {
    sbHide("small:" + Math.round(rect.height) + ":" + ch + ":" + (sh - ch));
    return;
  }
  const trackH = Math.round(rect.height);
  const thumbH = Math.max(28, Math.min(trackH, Math.round((ch / sh) * trackH)));
  const maxTop = trackH - thumbH;
  const offset = maxTop > 0 ? (el.scrollTop / (sh - ch)) * maxTop : 0;
  const top = Math.round(rect.top);
  const st = sb.root.style;
  st.display = "block";
  st.top = top + "px";
  st.height = trackH + "px";
  st.right = Math.round(window.innerWidth - rect.right) + "px";
  sb.root.dataset.ccWhy = "ok:" + sh + ":" + ch;
  const th = sb.thumb.style;
  th.height = thumbH + "px";
  th.top = Math.max(0, Math.min(maxTop, Math.round(offset))) + "px";
}

function sbTick() {
  if (!sb.enabled) return;
  const el = sbTarget();
  sb.target = el;
  if (!el || !sb.root) {
    sbHide("tick");
    return;
  }
  sbUpdate();
  const hot = el.matches(":hover") || sb.root.matches(":hover") || !!sb.drag || Date.now() - sb.lastScroll < 900;
  sb.root.classList.toggle("is-on", hot);
  sb.root.style.pointerEvents = "none";
}

function sbDown(e) {
  const el = sb.target;
  if (!el || !sb.root) return;
  e.preventDefault();
  sb.drag = {
    y: e.clientY,
    top: el.scrollTop,
    thumbH: sb.thumb.offsetHeight,
    trackH: sb.root.offsetHeight,
  };
  sb.thumb.classList.add("is-drag");
  try {
    sb.thumb.setPointerCapture(e.pointerId);
  } catch (err) {}
  window.addEventListener("pointermove", sbMove);
  window.addEventListener("pointerup", sbUp, { once: true });
}

function sbMove(e) {
  const d = sb.drag;
  const el = sb.target;
  if (!d || !el) return;
  const maxTop = d.trackH - d.thumbH;
  if (maxTop <= 0) return;
  const ratio = (el.scrollHeight - el.clientHeight) / maxTop;
  el.scrollTop = d.top + (e.clientY - d.y) * ratio;
}

function sbUp() {
  sb.drag = null;
  if (sb.thumb) sb.thumb.classList.remove("is-drag");
  window.removeEventListener("pointermove", sbMove);
  sbUpdate();
}

function sbApply(it) {
  const on = !!(it && it.enabled);
  sb.enabled = on;
  if (!on) {
    if (sb.root) sb.root.style.display = "none";
    if (sb.timer) {
      clearInterval(sb.timer);
      sb.timer = 0;
    }
    return;
  }
  if (!document.body) return;
  sbCreate();
  sb.target = sbTarget();
  sbUpdate();
  if (!sb.timer) sb.timer = setInterval(sbTick, 500);
}

const EXTRA_CSS = {
  "other.scrollbar": scrollbarCss,
};

// 每个颜色角色单独一个 <style>，修改某一项时只更新对应的那一条规则，避免整张样式表重建
const STYLE_ORDER = Object.keys(ROLE_CSS).filter((p) => p !== "middle.selectedBg").concat(["middle.selectedBg", "other.scrollbar"]);
const styleNodes = new Map();
let styleNodesReady = false;

function getStyleNode(path) {
  let node = styleNodes.get(path);
  if (node && node.isConnected) return node;
  const id = "column-color-" + path.replace(/\./g, "-");
  let existing = document.getElementById(id);
  if (!existing) {
    existing = document.querySelector('style[data-cc-path="' + path + '"]');
  }
  if (existing) {
    styleNodes.set(path, existing);
    return existing;
  }
  node = document.createElement("style");
  node.id = id;
  node.setAttribute("data-cc-path", path);
  document.head.appendChild(node);
  styleNodes.set(path, node);
  return node;
}

function applyStyle(paths) {
  if (!document.head) return;
  const legacy = document.getElementById("column-color-style");
  if (legacy) legacy.remove();
  if (!styleNodesReady) {
    for (const path of STYLE_ORDER) getStyleNode(path);
    styleNodesReady = true;
  }
  const list = paths && paths.length ? paths : STYLE_ORDER;
  for (const path of list) {
    const it = getItemFrom(config, path);
    let css = "";
    if (EXTRA_CSS[path]) css = it && it.enabled ? EXTRA_CSS[path](it) : "";
    else if (ROLE_CSS[path]) css = it && it.enabled ? ROLE_CSS[path](hsbToHex(it), it) : "";
    else continue;
    const node = getStyleNode(path);
    if (node.textContent !== css) node.textContent = css;
    if (path === "other.scrollbar") sbApply(it);
  }
}

function diffPaths(prev, next) {
  const changed = [];
  for (const path of STYLE_ORDER) {
    if (JSON.stringify(getItemFrom(prev, path)) !== JSON.stringify(getItemFrom(next, path))) changed.push(path);
  }
  return changed;
}

applyStyle();

if (api && api.onUpdate) {
  api.onUpdate((next) => {
    if (saveTimer !== null) return;
    const normalized = normalize(next);
    const changed = diffPaths(config, normalized);
    config = normalized;
    if (changed.length) applyStyle(changed);
    if (ui) {
      for (const path of changed) {
        if (ui.rows.has(path)) syncRow(path);
      }
      updatePreview();
    }
  });
}

// 拖拽时按 50ms 节流保存；指针抬起时立即 flush 最终值
function scheduleSave() {
  if (saveTimer !== null) return;
  const wait = Math.max(0, 50 - (Date.now() - lastSaveAt));
  saveTimer = setTimeout(flushSave, wait);
}

function flushSave() {
  if (saveTimer !== null) clearTimeout(saveTimer);
  saveTimer = null;
  lastSaveAt = Date.now();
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
.cc-sentinel { height: 0; }
.cc-tabs-wrap {
  position: sticky;
  top: 0;
  z-index: 30;
  margin: 0 -6px 14px;
  padding: 10px 6px;
  background: transparent;
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
}
.cc-tabs {
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: center;
  gap: 0;
  width: fit-content;
  margin: 0 auto;
  padding: 0;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--cc-border);
  background: rgba(128, 128, 128, 0.16);
}
.cc-tab {
  appearance: none;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  opacity: 0.62;
  font-size: 14px;
  font-weight: 500;
  height: 36px;
  width: 148px;
  max-width: 28vw;
  padding: 0 18px;
  cursor: pointer;
  white-space: nowrap;
  flex: 0 0 auto;
  transition: background-color 0.16s ease, color 0.16s ease, opacity 0.16s ease;
}
.cc-tab:not(.is-on):hover { opacity: 0.9; }
.cc-tab.is-on {
  background: var(--global-brand_standard, #0099ff);
  color: #ffffff;
  opacity: 1;
}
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
.cc-pv-middle { flex: 0 0 200px; border-left: 1px solid var(--cc-border); border-right: 1px solid var(--cc-border); padding: 8px 8px; display: flex; flex-direction: column; gap: 2px; }
.cc-pv-row { padding: 3px 6px; border-radius: 6px; transition: background-color 0.16s ease; }
.cc-pv-line { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cc-pv-name { font-size: 13px; font-weight: 500; }
.cc-pv-time { font-size: 10px; }
.cc-pv-sub { font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 0; }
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
.cc-card[hidden] { display: none !important; }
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
/* 拖拽过程中关闭过渡动画，减少每帧重绘开销 */
.cc-settings.is-dragging .cc-item,
.cc-settings.is-dragging .cc-pv-col,
.cc-settings.is-dragging .cc-pv-row,
.cc-settings.is-dragging .cc-pv-bubble {
  transition: none !important;
}
.cc-swatch {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  flex: 0 0 auto;
  border: 1px solid var(--cc-border);
  box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.28);
  cursor: default;
  overflow: hidden;
}
.cc-swatch--bar { display: flex; align-items: flex-end; justify-content: flex-end; background: rgba(128, 128, 128, 0.12); }
.cc-swatch--bar i { display: block; width: 5px; height: 22px; margin: 0 6px 8px 0; border-radius: 3px; background: #a8a8a8; }
.cc-num--wide { min-width: 138px; }
.cc-num--wide input { width: 34px; }
.cc-num i { font-style: normal; font-size: 10px; opacity: 0.45; white-space: nowrap; flex: 0 0 auto; pointer-events: none; }
.cc-item-info { flex: 1 1 130px; min-width: 0; }
.cc-item-name { font-size: 14px; font-weight: 600; margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cc-item-desc { font-size: 11px; opacity: 0.5; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cc-hsb { display: flex; align-items: center; gap: 5px; flex: 0 0 auto; }
.cc-num {
  position: relative;
  display: flex;
  align-items: center;
  gap: 2px;
  height: 38px;
  padding: 0 6px 7px;
  border-radius: 8px;
  border: 1px solid var(--cc-border);
  background: rgba(255, 255, 255, 0.04);
  cursor: ew-resize;
  touch-action: none;
  user-select: none;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}
.cc-num:hover { background: var(--cc-hover); }
.cc-num.is-drag { border-color: rgba(0, 153, 255, 0.65); background: var(--cc-hover); }
.cc-num span { font-size: 10px; font-weight: 700; opacity: 0.45; pointer-events: none; }
.cc-num input {
  width: 28px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 13px;
  text-align: right;
  outline: none;
  padding: 0;
  font-family: ui-monospace, Consolas, "Courier New", monospace;
  user-select: none;
  pointer-events: none;
  cursor: ew-resize;
}
.cc-num input:not([readonly]) {
  pointer-events: auto;
  user-select: text;
  cursor: text;
}
.cc-num i { font-style: normal; font-size: 10px; opacity: 0.4; width: 8px; text-align: left; pointer-events: none; }
.cc-num-track {
  position: absolute;
  left: 6px;
  right: 6px;
  bottom: 6px;
  height: 3px;
  border-radius: 2px;
  background: var(--track, rgba(128, 128, 128, 0.3));
  pointer-events: none;
}
.cc-num-thumb {
  position: absolute;
  top: 50%;
  left: var(--p, 0%);
  width: 9px;
  height: 9px;
  margin: -4.5px 0 0 -4.5px;
  border-radius: 50%;
  background: var(--thumb, #ffffff);
  border: 1.5px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);
  box-sizing: border-box;
}
.cc-hex {
  width: 82px;
  height: 34px;
  flex: 0 0 auto;
  padding: 0 6px;
  border-radius: 8px;
  border: 1px solid var(--cc-border);
  background: rgba(255, 255, 255, 0.04);
  color: inherit;
  font-size: 12px;
  font-family: ui-monospace, Consolas, "Courier New", monospace;
  text-align: center;
  outline: none;
  user-select: text;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}
.cc-hex:hover { background: var(--cc-hover); }
.cc-hex:focus { border-color: rgba(0, 153, 255, 0.65); background: rgba(128, 128, 128, 0.08); }
.cc-hex.is-invalid { border-color: #e5484d; background: rgba(229, 72, 77, 0.08); }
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
@media (max-width: 660px) {
  .cc-item { flex-wrap: wrap; row-gap: 8px; }
  .cc-item-info { flex: 1 1 120px; }
  .cc-hsb { order: 3; }
  .cc-hex { order: 4; margin-left: auto; }
  .cc-switch { order: 5; }
}
`;
}

function itemRowHtml(item) {
  const it = getItemFrom(config, item.path);
  if (item.kind === "number") {
    const field = item.field || "gap";
    const value = Number(it && it[field]) || 0;
    return `
    <div class="cc-item cc-item--number${it.enabled ? " is-active" : ""}" data-path="${item.path}" data-kind="number" data-field="${field}" style="--c:#a8a8a8">
      <div class="cc-swatch cc-swatch--bar" title="滚动条示意"><i></i></div>
      <div class="cc-item-info">
        <div class="cc-item-name">${item.name}</div>
        <div class="cc-item-desc">${item.desc}</div>
      </div>
      <div class="cc-hsb">
        <div class="cc-num cc-num--wide" data-num="${field}" title="左右拖拽调节间距，双击可直接输入">
          <span>间距</span><input type="text" inputmode="numeric" readonly data-role="${field}" value="${value}" aria-label="${item.name}间距"><i>px</i>
          <div class="cc-num-track"><div class="cc-num-thumb"></div></div>
        </div>
      </div>
      <label class="cc-switch" title="启用 / 关闭">
        <input type="checkbox" data-role="toggle" ${it.enabled ? "checked" : ""}>
        <span class="cc-slider"></span>
      </label>
    </div>`;
  }
  const hex = hsbToHex(it);
  return `
    <div class="cc-item${it.enabled ? " is-active" : ""}" data-path="${item.path}" style="--c:${hex}">
      <div class="cc-swatch" title="颜色预览" style="background:${hex}"></div>
      <div class="cc-item-info">
        <div class="cc-item-name">${item.name}</div>
        <div class="cc-item-desc">${item.desc}</div>
      </div>
      <div class="cc-hsb">
        <div class="cc-num" data-num="h" title="左右拖拽调节色相，双击可直接输入">
          <span>H</span><input type="text" inputmode="numeric" readonly data-role="h" value="${it.h}" aria-label="${item.name}色相 H"><i>°</i>
          <div class="cc-num-track"><div class="cc-num-thumb"></div></div>
        </div>
        <div class="cc-num" data-num="s" title="左右拖拽调节饱和度，双击可直接输入">
          <span>S</span><input type="text" inputmode="numeric" readonly data-role="s" value="${it.s}" aria-label="${item.name}饱和度 S"><i>%</i>
          <div class="cc-num-track"><div class="cc-num-thumb"></div></div>
        </div>
        <div class="cc-num" data-num="b" title="左右拖拽调节亮度，双击可直接输入">
          <span>B</span><input type="text" inputmode="numeric" readonly data-role="b" value="${it.b}" aria-label="${item.name}亮度 B"><i>%</i>
          <div class="cc-num-track"><div class="cc-num-thumb"></div></div>
        </div>
      </div>
      <input class="cc-hex" type="text" data-role="hex" value="${hex}" maxlength="20" spellcheck="false" autocomplete="off" aria-label="${item.name}颜色数值" title="直接输入颜色值：#RRGGBB、rgb(r,g,b) 或 hsb(h,s,b)">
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
        <div class="cc-pv-row">
          <div class="cc-pv-line"><span class="cc-pv-name" data-pv="midName">会话名称</span><span class="cc-pv-time" data-pv="midTime">12:34</span></div>
          <div class="cc-pv-sub" data-pv="midSummary">消息摘要预览文字</div>
        </div>
        <div class="cc-pv-row" data-pv="midSelRow">
          <div class="cc-pv-line"><span class="cc-pv-name" data-pv="midSel">群聊名称</span><span class="cc-pv-time" data-pv="midSel">12:30</span></div>
          <div class="cc-pv-sub" data-pv="midSel">另一条消息摘要</div>
        </div>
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
  const tabs = GROUPS.map((col, i) => `<button class="cc-tab${i === 0 ? " is-on" : ""}" type="button" data-tab="${col.col}">${col.title}</button>`).join("");
  const cards = GROUPS.map((col, i) => `
    <section class="cc-card" data-col="${col.col}"${i === 0 ? "" : " hidden"}>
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
        <p>左栏、中栏、右栏分别设置底色、字体颜色与图标颜色。H / S / B 直接左右拖拽调节（双击可输入数字），右侧输入框可直接填写颜色值（#RRGGBB / rgb(r,g,b) / hsb(h,s,b)）；「其他」里可调整滚动条离边缘的间距（鼠标划过时自动加宽 50%）。修改后立即同步到 QQ 并自动保存。</p>
      </div>
      ${previewHtml()}
      <div class="cc-sentinel"></div>
      <div class="cc-tabs-wrap">
        <div class="cc-tabs" role="tablist">${tabs}</div>
      </div>
      ${cards}
      <div class="cc-footer">
        <span class="cc-tip">每一行右侧开关打开后才会覆盖 QQ 默认颜色，关闭后恢复默认；中栏底色开启后选中会话会自动使用同色系浅高亮，想指定具体颜色可单独打开「选中会话底色」。</span>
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
  const midBg = getItemFrom(config, "middle.bg");
  const midSelBg = getItemFrom(config, "middle.selectedBg");
  let pvSelBg = "#0099ff";
  if (midSelBg && midSelBg.enabled) pvSelBg = hsbToHex(midSelBg);
  else if (midBg && midBg.enabled) pvSelBg = selectedBgHex(midBg);
  setBg("midSelRow", pvSelBg);
  setColor("midSel", effectiveColor("middle.text.selected", "#ffffff"));
  setBg("rightBg", effectiveColor("right.bg", "#f2f2f2"));
  setColor("rightTitle", effectiveColor("right.text.title", "#000000"));
  setColor("rightReceived", effectiveColor("right.text.received", "#000000"));
  setColor("rightSent", effectiveColor("right.text.sent", "#ffffff"));
  setColor("rightSecondary", effectiveColor("right.text.secondary", "#999999"));
}

function numTrack(field, it) {
  if (field === "h") {
    return "linear-gradient(90deg, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)";
  }
  if (field === "s") {
    return `linear-gradient(90deg, ${hsbToHex({ h: it.h, s: 0, b: it.b })}, ${hsbToHex({ h: it.h, s: 100, b: it.b })})`;
  }
  return `linear-gradient(90deg, #000000, ${hsbToHex({ h: it.h, s: it.s, b: 100 })})`;
}

function syncRow(path, skipField) {
  if (!ui) return;
  const rec = ui.rows.get(path);
  if (!rec) return;
  const it = getItemFrom(config, path);
  if (!it) return;
  rec.toggle.checked = it.enabled;
  rec.row.classList.toggle("is-active", it.enabled);
  if (rec.kind === "number") {
    const field = rec.fields[0];
    const pct = Math.min(1, Math.max(0, it[field] / rec.max)) * 100;
    const num = rec.num[field];
    if (num) {
      num.style.setProperty("--p", pct.toFixed(2) + "%");
      num.style.setProperty("--track", "linear-gradient(90deg, rgba(128,128,128,0.22), rgba(128,128,128,0.72))");
      num.style.setProperty("--thumb", "#a8a8a8");
    }
    const input = rec[field];
    const editing = document.activeElement === input && !input.readOnly;
    if (input && !editing && skipField !== field) {
      const sv = String(it[field]);
      if (input.value !== sv) input.value = sv;
    }
    return;
  }
  const hex = hsbToHex(it);
  rec.row.style.setProperty("--c", hex);
  rec.swatch.style.backgroundColor = hex;
  if (skipField !== "hex" && rec.hex && document.activeElement !== rec.hex) {
    if (rec.hex.value !== hex) rec.hex.value = hex;
    rec.hex.classList.remove("is-invalid");
  }
  for (const field of rec.fields) {
    const input = rec[field];
    const editing = document.activeElement === input && !input.readOnly;
    if (!editing && field !== skipField) {
      const sv = String(it[field]);
      if (input.value !== sv) input.value = sv;
    }
    const num = rec.num[field];
    const max = field === "h" ? 360 : 100;
    const pct = Math.min(1, Math.max(0, it[field] / max)) * 100;
    num.style.setProperty("--p", pct.toFixed(2) + "%");
    num.style.setProperty("--track", numTrack(field, it));
    num.style.setProperty("--thumb", hex);
  }
}

function updateSettingsView() {
  if (!ui) return;
  for (const path of ui.rows.keys()) syncRow(path);
  updatePreview();
}

function getScrollParent(el) {
  let p = el.parentElement;
  while (p) {
    const style = getComputedStyle(p);
    if (/(auto|scroll|overlay)/.test(style.overflowY) && p.scrollHeight > p.clientHeight + 2) return p;
    p = p.parentElement;
  }
  return document.scrollingElement || document.documentElement;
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
    const kind = rowEl.dataset.kind === "number" ? "number" : "color";
    let def = {};
    for (const col of GROUPS) for (const group of col.groups) for (const entry of group.items) if (entry.path === path) def = entry;
    const fields = kind === "number" ? [def.field || "gap"] : ["h", "s", "b"];
    const rec = {
      row: rowEl,
      kind,
      max: def.max || 24,
      fields,
      swatch: rowEl.querySelector(".cc-swatch"),
      hex: rowEl.querySelector('[data-role="hex"]'),
      num: {},
      toggle: rowEl.querySelector('[data-role="toggle"]'),
    };
    for (const field of fields) {
      rec[field] = rowEl.querySelector(`[data-role="${field}"]`);
      rec.num[field] = rowEl.querySelector(`[data-num="${field}"]`);
    }
    rows.set(path, rec);
  });
  const tabs = Array.from(root.querySelectorAll(".cc-tab"));
  const cards = Array.from(root.querySelectorAll(".cc-card"));
  const sentinel = root.querySelector(".cc-sentinel");
  ui = { root, rows, pv, tabs, cards, sentinel, active: "left" };

  const setActive = (col) => {
    ui.active = col;
    tabs.forEach((btn) => btn.classList.toggle("is-on", btn.dataset.tab === col));
    cards.forEach((card) => { card.hidden = card.dataset.col !== col; });
  };

  for (const btn of tabs) {
    btn.addEventListener("click", () => {
      if (btn.dataset.tab === ui.active) return;
      setActive(btn.dataset.tab);
      const sp = getScrollParent(root);
      const isDoc = sp === document.scrollingElement || sp === document.documentElement;
      const parentTop = isDoc ? 0 : sp.getBoundingClientRect().top;
      const delta = sentinel.getBoundingClientRect().top - parentTop;
      if (delta < 0) sp.scrollTop += delta;
    });
  }

  for (const [path, rec] of rows) {
    const get = () => getItemFrom(config, path);
    const clampField = (field, value) => {
      const max = field === "h" ? 360 : 100;
      const n = Number(value);
      if (!Number.isFinite(n)) return get()[field];
      return Math.min(max, Math.max(0, Math.round(n)));
    };
    const setColor = (h, s, b, skipField) => {
      const it = get();
      it.h = clampField("h", h);
      it.s = clampField("s", s);
      it.b = clampField("b", b);
      if (!it.enabled) {
        it.enabled = true;
        rec.toggle.checked = true;
      }
      applyStyle([path]);
      syncRow(path, skipField);
      updatePreview();
      scheduleSave();
    };
    const setGap = (value, skipField) => {
      const it = get();
      const field = rec.fields[0];
      const n = Math.min(rec.max, Math.max(0, Math.round(Number(value))));
      if (!Number.isFinite(n)) return;
      it[field] = n;
      if (!it.enabled) {
        it.enabled = true;
        rec.toggle.checked = true;
      }
      applyStyle([path]);
      syncRow(path, skipField);
      scheduleSave();
    };
    const commit = (vals, skipField) => {
      if (rec.kind === "number") setGap(vals[rec.fields[0]], skipField);
      else setColor(vals.h, vals.s, vals.b, skipField);
    };

    rec.toggle.addEventListener("change", () => {
      const it = get();
      it.enabled = rec.toggle.checked;
      applyStyle([path]);
      syncRow(path);
      updatePreview();
      flushSave();
    });

    // 右侧颜色数值：可直接输入
    if (rec.hex) {
      rec.hex.addEventListener("focus", () => {
        rec.hex.select();
      });
      rec.hex.addEventListener("input", () => {
        const parsed = parseColorInput(rec.hex.value, false);
        if (!parsed) return;
        rec.hex.classList.remove("is-invalid");
        setColor(parsed.h, parsed.s, parsed.b, "hex");
      });
      rec.hex.addEventListener("keydown", (event) => {
        if (event.key === "Enter") rec.hex.blur();
        else if (event.key === "Escape") {
          syncRow(path);
          rec.hex.blur();
        }
      });
      rec.hex.addEventListener("blur", () => {
        const parsed = parseColorInput(rec.hex.value, true);
        if (parsed) {
          rec.hex.classList.remove("is-invalid");
          setColor(parsed.h, parsed.s, parsed.b, "hex");
          rec.hex.value = hsbToHex(get());
          syncRow(path);
          flushSave();
        } else {
          rec.hex.classList.add("is-invalid");
          setTimeout(() => {
            rec.hex.classList.remove("is-invalid");
            syncRow(path);
          }, 900);
        }
      });
    }

    for (const field of rec.fields) {
      const input = rec[field];
      const numEl = rec.num[field];
      const isGap = rec.kind === "number";
      const max = isGap ? rec.max : field === "h" ? 360 : 100;
      const sens = isGap ? 0.15 : field === "h" ? 1 : 0.6;
      let drag = null;
      let lastDown = 0;
      let dragRaf = 0;
      let pending = null;

      const applyPending = () => {
        if (!pending) return;
        const p = pending;
        pending = null;
        const it = get();
        if (isGap) {
          if (it[field] === p.value && it.enabled) return;
          commit(p);
          return;
        }
        if (it.h === p.h && it.s === p.s && it.b === p.b && it.enabled) return;
        commit(p);
      };
      const flushDragFrame = () => {
        if (dragRaf) {
          cancelAnimationFrame(dragRaf);
          dragRaf = 0;
        }
        applyPending();
      };

      // H / S / B / 间距 直接左右拖拽调节；快速双击可临时切换为键盘输入
      numEl.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || !input.readOnly) return;
        const now = performance.now();
        if (now - lastDown < 320) {
          lastDown = 0;
          event.preventDefault();
          input.readOnly = false;
          input.focus();
          input.select();
          return;
        }
        lastDown = now;
        event.preventDefault();
        const it0 = get();
        drag = isGap
          ? { id: event.pointerId, x: event.clientX, start: Number(it0[field]) }
          : { id: event.pointerId, x: event.clientX, start: Number(it0[field]), h: it0.h, s: it0.s, b: it0.b };
        numEl.classList.add("is-drag");
        if (ui && ui.root) ui.root.classList.add("is-dragging");
        try { numEl.setPointerCapture(event.pointerId); } catch (error) {}
      });
      numEl.addEventListener("pointermove", (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.x;
        const v = Math.max(0, Math.min(max, Math.round(drag.start + dx * sens)));
        const next = isGap ? { value: v } : { h: drag.h, s: drag.s, b: drag.b };
        if (!isGap) next[field] = v;
        if (pending && JSON.stringify(pending) === JSON.stringify(next)) return;
        pending = next;
        if (!dragRaf) {
          dragRaf = requestAnimationFrame(() => {
            dragRaf = 0;
            applyPending();
          });
        }
      });
      const finishDrag = (event) => {
        drag = null;
        numEl.classList.remove("is-drag");
        if (ui && ui.root) ui.root.classList.remove("is-dragging");
        if (event && event.pointerId !== undefined) {
          try { numEl.releasePointerCapture(event.pointerId); } catch (error) {}
        }
        flushDragFrame();
        flushSave();
      };
      numEl.addEventListener("pointerup", (event) => { if (drag) finishDrag(event); });
      numEl.addEventListener("pointercancel", (event) => { if (drag) finishDrag(event); });
      numEl.addEventListener("lostpointercapture", () => { if (drag) finishDrag(null); });

      // 双击数字可临时切换为键盘输入（部分环境 pointerdown 已拦截鼠标事件，这里作为兜底）
      numEl.addEventListener("dblclick", (event) => {
        event.preventDefault();
        if (!input.readOnly) return;
        input.readOnly = false;
        input.focus();
        input.select();
      });
      input.addEventListener("input", () => {
        if (input.readOnly) return;
        const raw = input.value.trim();
        if (!/^\d{1,3}$/.test(raw)) return;
        const n = Math.min(max, Math.max(0, Number(raw)));
        if (isGap) commit({ value: n }, field);
        else {
          const it = get();
          const vals = { h: it.h, s: it.s, b: it.b };
          vals[field] = n;
          commit(vals, field);
        }
      });
      input.addEventListener("blur", () => {
        if (input.readOnly) return;
        input.readOnly = true;
        syncRow(path);
        flushSave();
      });
      input.addEventListener("keydown", (event) => {
        if (input.readOnly) return;
        if (event.key === "Enter") input.blur();
        else if (event.key === "Escape") {
          input.readOnly = true;
          syncRow(path);
          input.blur();
        }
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