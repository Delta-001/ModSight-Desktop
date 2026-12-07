import { app, BrowserWindow, clipboard, globalShortcut, ipcMain, Menu, screen } from "electron";
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";

import { followEvents, rpc } from "./bridge";

export type Mode = "bubble" | "drop" | "panel";

const SIZES: Record<Mode, [number, number]> = {
    bubble: [64, 64],
    drop: [240, 150],
    panel: [460, 740]
};
const SHORTCUT = "CommandOrControl+Shift+M";

let win: BrowserWindow | null = null;
let mode: Mode = "bubble";
// Position de la pastille, d'où s'ouvre le panneau
let anchor = { x: 0, y: 0 };
let dropTimer: ReturnType<typeof setTimeout> | undefined;
let connected = false;

const prefsFile = () => join(app.getPath("userData"), "position.json");

function loadAnchor() {
    try {
        const saved = JSON.parse(readFileSync(prefsFile(), "utf8"));
        if (typeof saved.x === "number" && typeof saved.y === "number") return saved as { x: number; y: number; };
    } catch { }
    const { workArea } = screen.getPrimaryDisplay();
    return { x: workArea.x + workArea.width - 96, y: workArea.y + Math.round(workArea.height / 3) };
}

function saveAnchor() {
    try {
        writeFileSync(prefsFile(), JSON.stringify(anchor));
    } catch { }
}

/** Taille et position d'un mode : le panneau s'ouvre depuis la pastille, vers l'intérieur de l'écran */
function boundsFor(m: Mode) {
    const [width, height] = SIZES[m];
    const [bw, bh] = SIZES.bubble;
    const { workArea: wa } = screen.getDisplayNearestPoint({ x: anchor.x + bw / 2, y: anchor.y + bh / 2 });
    let x = anchor.x + bw / 2 > wa.x + wa.width / 2 ? anchor.x + bw - width : anchor.x;
    let y = anchor.y + bh / 2 > wa.y + wa.height / 2 ? anchor.y + bh - height : anchor.y;
    x = Math.min(Math.max(x, wa.x), wa.x + wa.width - width);
    y = Math.min(Math.max(y, wa.y), wa.y + wa.height - height);
    return { x: Math.round(x), y: Math.round(y), width, height };
}

function setMode(next: Mode) {
    if (!win) return;
    clearTimeout(dropTimer);
    mode = next;
    win.setBounds(boundsFor(next));
    win.webContents.send("mode", next);
    if (next === "panel") {
        win.show();
        win.focus();
        if (process.platform === "darwin") app.focus({ steal: true });
    }
}

function createWindow() {
    anchor = loadAnchor();
    win = new BrowserWindow({
        ...boundsFor("bubble"),
        frame: false,
        transparent: true,
        resizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        hasShadow: false,
        alwaysOnTop: true,
        show: false,
        title: "ModSight",
        webPreferences: {
            preload: join(__dirname, "../preload/index.js"),
            sandbox: true,
            contextIsolation: true
        }
    });
    win.setAlwaysOnTop(true, "floating");
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.once("ready-to-show", () => win?.showInactive());

    if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL);
    else void win.loadFile(join(__dirname, "../renderer/index.html"));

    // Aucun lien ne s'ouvre dans l'app
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", e => e.preventDefault());
}

function registerIpc() {
    ipcMain.handle("rpc", (_, method: string, params: unknown) =>
        rpc(method, params).then(value => ({ ok: true, value }), (e: Error) => ({ ok: false, error: e.message })));
    ipcMain.on("set-mode", (_, next: Mode) => setMode(next));
    ipcMain.handle("get-mode", () => mode);
    ipcMain.handle("get-status", () => connected);
    ipcMain.on("copy", (_, text: string) => clipboard.writeText(text));

    // Déplacement de la pastille à la souris
    ipcMain.on("move-by", (_, dx: number, dy: number) => {
        if (!win || mode !== "bubble") return;
        anchor = { x: anchor.x + Math.round(dx), y: anchor.y + Math.round(dy) };
        win.setPosition(anchor.x, anchor.y);
    });
    ipcMain.on("move-end", saveAnchor);

    ipcMain.on("bubble-menu", () => {
        Menu.buildFromTemplate([
            { label: "Ouvrir ModSight", click: () => setMode("panel") },
            { type: "separator" },
            { label: "Quitter ModSight Desktop", click: () => app.quit() }
        ]).popup({ window: win ?? undefined });
    });
}

app.whenReady().then(() => {
    if (process.platform === "darwin") app.dock?.hide();
    createWindow();
    registerIpc();

    globalShortcut.register(SHORTCUT, () => setMode(mode === "panel" ? "bubble" : "panel"));

    followEvents(
        (event, data) => {
            win?.webContents.send("bridge-event", event, data);
            // Glisser commencé dans Discord : la pastille devient une zone de dépôt
            if (event === "drag-start" && mode === "bubble") setMode("drop");
            if (event === "drag-end" && mode === "drop") dropTimer = setTimeout(() => setMode("bubble"), 800);
        },
        status => {
            connected = status;
            win?.webContents.send("bridge-status", status);
        }
    );
});

if (!app.requestSingleInstanceLock()) app.quit();
else app.on("second-instance", () => setMode("panel"));

app.on("will-quit", () => globalShortcut.unregisterAll());
app.on("window-all-closed", () => app.quit());
