import { contextBridge, ipcRenderer, IpcRendererEvent } from "electron";

type Mode = "bubble" | "drop" | "panel";

function listen<T extends unknown[]>(channel: string, cb: (...args: T) => void) {
    const handler = (_: IpcRendererEvent, ...args: unknown[]) => cb(...args as T);
    ipcRenderer.on(channel, handler);
    return () => void ipcRenderer.removeListener(channel, handler);
}

const api = {
    rpc: async (method: string, params?: unknown) => {
        const reply = await ipcRenderer.invoke("rpc", method, params);
        if (!reply.ok) throw new Error(reply.error);
        return reply.value;
    },
    getMode: (): Promise<Mode> => ipcRenderer.invoke("get-mode"),
    getStatus: (): Promise<boolean> => ipcRenderer.invoke("get-status"),
    setMode: (mode: Mode) => ipcRenderer.send("set-mode", mode),
    copy: (text: string) => ipcRenderer.send("copy", text),
    moveBy: (dx: number, dy: number) => ipcRenderer.send("move-by", dx, dy),
    moveEnd: () => ipcRenderer.send("move-end"),
    bubbleMenu: () => ipcRenderer.send("bubble-menu"),
    onMode: (cb: (mode: Mode) => void) => listen("mode", cb),
    onStatus: (cb: (connected: boolean) => void) => listen("bridge-status", cb),
    onEvent: (cb: (event: string, data: unknown) => void) => listen("bridge-event", cb)
};

export type ModSightApi = typeof api;

contextBridge.exposeInMainWorld("modsight", api);
