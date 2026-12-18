const { ipcMain, webContents } = require("electron");
const fs = require("fs");
const path = require("path");

const SLUG = "column_color";
const dataPath = LiteLoader.plugins[SLUG].path.data;
const configPath = path.join(dataPath, "config.json");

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
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || "").trim());
  if (!m) return null;
  const num = parseInt(m[1], 16);
  return rgbToHsb((num >> 16) & 255, (num >> 8) & 255, num & 255);
}

function normalize(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const col of ["left", "middle", "right"]) {
    const colSrc = src[col] && typeof src[col] === "object" ? src[col] : {};
    const colOut = {};

    // 兼容 v0.1 配置：{ left: { enabled, color: "#rrggbb" } } → bg 的 HSB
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

try {
  if (!fs.existsSync(dataPath)) fs.mkdirSync(dataPath, { recursive: true });
} catch (error) {
  console.log("[分栏底色] 创建数据目录失败", error);
}

let config = normalize(null);
try {
  if (fs.existsSync(configPath)) {
    config = normalize(JSON.parse(fs.readFileSync(configPath, "utf8")));
  }
} catch (error) {
  console.log("[分栏底色] 读取配置失败，使用默认配置", error);
}

function save() {
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf8");
  } catch (error) {
    console.log("[分栏底色] 保存配置失败", error);
  }
}

function broadcast() {
  for (const wc of webContents.getAllWebContents()) {
    try {
      if (!wc.isDestroyed()) wc.send("LiteLoader.column_color.updateConfig", config);
    } catch (error) {}
  }
}

save();

ipcMain.handle("LiteLoader.column_color.getConfig", () => config);

ipcMain.handle("LiteLoader.column_color.setConfig", (event, incoming) => {
  config = normalize(incoming);
  save();
  broadcast();
  return config;
});

console.log("[分栏底色] 插件主进程已加载，配置文件：", configPath);