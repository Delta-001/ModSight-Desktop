import { DragEvent, useEffect, useState } from "react";

import { api, call, Mode, Target } from "./api";
import { Bubble } from "./components/Bubble";
import { Panel } from "./components/Panel";

/** Lit ce qui a été déposé et demande au plugin à quel membre (et message) cela correspond */
async function resolveDrop(dt: DataTransfer) {
    let modsight: unknown;
    try {
        const raw = dt.getData("application/x-modsight");
        if (raw) modsight = JSON.parse(raw);
    } catch { }
    const text = dt.getData("text/uri-list") || dt.getData("text/plain");
    return call<Target | null>("resolve", { text, modsight });
}

export function App() {
    const [mode, setMode] = useState<Mode>("bubble");
    const [connected, setConnected] = useState(false);
    const [target, setTarget] = useState<Target | null>(null);
    const [error, setError] = useState<string | null>(null);
    // Incrémenté quand les données du plugin changent : les vues se rechargent
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        void api.getMode().then(setMode);
        void api.getStatus().then(setConnected);
        const off = [
            api.onMode(setMode),
            api.onStatus(setConnected),
            api.onEvent(event => {
                if (event === "changed") setRevision(r => r + 1);
            })
        ];
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") api.setMode("bubble");
        };
        window.addEventListener("keydown", onKey);
        return () => {
            off.forEach(f => f());
            window.removeEventListener("keydown", onKey);
        };
    }, []);

    function onDragOver(e: DragEvent) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
    }

    function onDragEnter(e: DragEvent) {
        e.preventDefault();
        // Glisser venu d'une autre app, ou pont non connecté : la pastille s'ouvre quand même en zone de dépôt
        if (mode === "bubble") api.setMode("drop");
    }

    async function onDrop(e: DragEvent) {
        e.preventDefault();
        try {
            const found = await resolveDrop(e.dataTransfer);
            if (found) {
                setTarget(found);
                setError(null);
            } else setError("Rien de reconnu : glisse un message, un avatar ou un lien de message depuis Discord, ou colle un ID.");
        } catch (err) {
            setError((err as Error).message);
        }
        api.setMode("panel");
    }

    return (
        <div className={`root root-${mode}`} onDragOver={onDragOver} onDragEnter={onDragEnter} onDrop={onDrop}>
            {mode === "bubble" && <Bubble connected={connected} />}
            {mode === "drop" && (
                <div className="dropzone">
                    <div className="dropzone-icon">👁</div>
                    <div>Dépose ici</div>
                    <div className="muted">message, avatar ou lien</div>
                </div>
            )}
            {mode === "panel" && (
                <Panel
                    connected={connected}
                    target={target}
                    error={error}
                    revision={revision}
                    onTarget={t => { setTarget(t); setError(null); }}
                    onError={setError}
                />
            )}
        </div>
    );
}
