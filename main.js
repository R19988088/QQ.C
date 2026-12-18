const { ipcMain, webContents } = require("electron");
const fs = require("fs");
const path = require("path");

const SLUG = "column_color";
const dataPath = LiteLoader.plugins[SLUG].path.data;
const configPath = path.join(dataPath, "config.json");
const HEX = /^#[0-9a-fA-F]{6}$/;
const DEFAULTS = {
  left: { enabled: false, color: "#f2f2f2" },
  middle: { enabled: false, color: "#ffffff" },
  right: { enabled: false, color: "#f2f2f2" },
};

function normalize(raw) {
  const out = {};
  for (const key of ["left", "middle", "right"]) {
    const src = raw && raw[key] ? raw[key] : {};
    let color = typeof src.color === "string" && HEX.test(src.color.trim()) ? src.color.trim().toLowerCase() : DEFAULTS[key].color;
    out[key] = { enabled: !!src.enabled, color };
  }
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