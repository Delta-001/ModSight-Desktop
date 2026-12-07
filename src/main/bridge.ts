// Client du pont local ouvert par le plugin ModSight dans Discord.
// Port et jeton sont lus dans <appData>/ModSight/bridge.json, écrit par le plugin à chaque démarrage.

import { app } from "electron";
import { readFile } from "fs/promises";
import { join } from "path";

interface BridgeConfig {
    port: number;
    token: string;
}

// MODSIGHT_BRIDGE_FILE : pour tester l'app contre un faux pont
const bridgeFile = () => process.env.MODSIGHT_BRIDGE_FILE ?? join(app.getPath("appData"), "ModSight", "bridge.json");

let config: BridgeConfig | null = null;

async function loadConfig() {
    try {
        const json = JSON.parse(await readFile(bridgeFile(), "utf8"));
        config = typeof json.port === "number" && typeof json.token === "string" ? json : null;
    } catch {
        config = null;
    }
    return config;
}

export class BridgeError extends Error { }

/** Appelle une méthode du plugin ; relit bridge.json si Discord a redémarré entre-temps */
export async function rpc(method: string, params?: unknown): Promise<unknown> {
    for (let attempt = 0; attempt < 2; attempt++) {
        const cfg = attempt === 0 && config ? config : await loadConfig();
        if (!cfg) throw new BridgeError("Pont introuvable : ouvre Discord et active « Pont local » dans les réglages ModSight.");
        try {
            const res = await fetch(`http://127.0.0.1:${cfg.port}/rpc`, {
                method: "POST",
                headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
                body: JSON.stringify({ method, params })
            });
            const reply = await res.json() as { ok: boolean; value?: unknown; error?: string; };
            if (res.status === 401 && attempt === 0) continue;
            if (!reply.ok) throw new BridgeError(reply.error ?? `Erreur ${res.status}`);
            return reply.value;
        } catch (e) {
            if (e instanceof BridgeError) throw e;
            // Connexion refusée : Discord a peut-être redémarré avec un autre port
            if (attempt === 1) throw new BridgeError("Discord ne répond pas : vérifie qu'il est ouvert et que le pont est activé.");
        }
    }
    throw new BridgeError("Pont indisponible");
}

/** Suit les évènements du plugin (SSE) et se reconnecte tout seul */
export function followEvents(onEvent: (event: string, data: unknown) => void, onStatus: (connected: boolean) => void) {
    let stopped = false;
    let controller: AbortController | undefined;

    async function connect() {
        while (!stopped) {
            const cfg = await loadConfig();
            if (cfg) {
                controller = new AbortController();
                try {
                    const res = await fetch(`http://127.0.0.1:${cfg.port}/events`, {
                        headers: { Authorization: `Bearer ${cfg.token}` },
                        signal: controller.signal
                    });
                    if (res.ok && res.body) {
                        onStatus(true);
                        await readStream(res.body, onEvent);
                    }
                } catch { }
            }
            onStatus(false);
            if (!stopped) await new Promise(r => setTimeout(r, 3000));
        }
    }

    void connect();
    return () => {
        stopped = true;
        controller?.abort();
    };
}

async function readStream(body: ReadableStream<Uint8Array>, onEvent: (event: string, data: unknown) => void) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (; ;) {
        const { value, done } = await reader.read();
        if (done) return;
        buffer += decoder.decode(value, { stream: true });
        let end: number;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
            const block = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            let event = "message";
            let data = "";
            for (const line of block.split("\n")) {
                if (line.startsWith("event: ")) event = line.slice(7);
                else if (line.startsWith("data: ")) data += line.slice(6);
            }
            if (!data) continue;
            try {
                onEvent(event, JSON.parse(data));
            } catch { }
        }
    }
}
