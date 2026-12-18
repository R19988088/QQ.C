const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("columnColor", {
  getConfig: () => ipcRenderer.invoke("LiteLoader.column_color.getConfig"),
  setConfig: (config) => ipcRenderer.invoke("LiteLoader.column_color.setConfig", config),
  onUpdate: (callback) => {
    const listener = (event, config) => callback(config);
    ipcRenderer.on("LiteLoader.column_color.updateConfig", listener);
    return () => ipcRenderer.removeListener("LiteLoader.column_color.updateConfig", listener);
  },
});