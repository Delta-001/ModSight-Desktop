import { FormEvent, useEffect, useState } from "react";

import { api, call, Status, Target } from "../api";
import { MemberView } from "./MemberView";

interface Props {
    connected: boolean;
    target: Target | null;
    error: string | null;
    revision: number;
    onTarget(t: Target): void;
    onError(e: string): void;
}

export function Panel({ connected, target, error, revision, onTarget, onError }: Props) {
    const [query, setQuery] = useState("");
    const [status, setStatus] = useState<Status | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    useEffect(() => {
        if (connected) call<Status>("status").then(setStatus, () => setStatus(null));
    }, [connected, revision]);

    useEffect(() => {
        if (!notice) return;
        const t = setTimeout(() => setNotice(null), 3500);
        return () => clearTimeout(t);
    }, [notice]);

    async function search(e: FormEvent) {
        e.preventDefault();
        if (!query.trim()) return;
        try {
            const found = await call<Target | null>("resolve", { text: query.trim() });
            if (found) {
                onTarget(found);
                setQuery("");
            } else onError("Aucun membre reconnu : colle un ID, une mention ou un lien de message.");
        } catch (err) {
            onError((err as Error).message);
        }
    }

    return (
        <div className="panel">
            <header className="panel-header">
                <span className={`dot ${connected ? "dot-on" : "dot-off"}`} title={connected ? "Connecté à Discord" : "Non connecté"} />
                <strong>ModSight</strong>
                <span className="muted ellipsis">{status?.guild?.name ?? (connected ? "aucun serveur configuré" : "Discord non connecté")}</span>
                <span className="grow" />
                <button className="icon" title="Réduire (Échap)" onClick={() => api.setMode("bubble")}>✕</button>
            </header>

            <form className="search" onSubmit={search}>
                <input placeholder="ID, mention ou lien de message" value={query} onChange={e => setQuery(e.target.value)} />
                <button type="submit" disabled={!connected}>Chercher</button>
            </form>

            <div className="panel-body">
                {!connected && (
                    <div className="notice">
                        Le pont avec Discord n'est pas connecté. Ouvre Discord, puis active <strong>Pont local pour l'app ModSight Desktop</strong> dans Réglages Discord → Vencord → Plugins → ModSight.
                    </div>
                )}
                {error && <div className="notice notice-danger">{error}</div>}
                {connected && !target && !error && (
                    <div className="empty">
                        <div className="empty-icon">👁</div>
                        Glisse un message, un avatar ou un membre de la liste depuis Discord sur la pastille, ou cherche un ID ci-dessus.
                    </div>
                )}
                {connected && target && <MemberView key={target.userId + (target.messageId ?? "")} target={target} revision={revision} notify={setNotice} />}
            </div>

            {notice && <div className="toast">{notice}</div>}
        </div>
    );
}
