const { app, BrowserWindow } = require("electron");

const workspaceUrl = "http://127.0.0.1:3000";

function createWindow() {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: "#ffffff",
    title: "Filtration Curve Analyzer",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== workspaceUrl) event.preventDefault();
  });
  return window.loadURL(workspaceUrl);
}

app.whenReady().then(createWindow);

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
