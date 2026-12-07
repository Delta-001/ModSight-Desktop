import { useEffect, useState } from "react";

import { api, call, Evidence, EvidenceMessage, formatDate } from "../api";

const time = (ts: number) => new Date(ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

/** Pièce jointe stockée par le plugin : image ou vidéo affichée, sinon lien de téléchargement */
function Attachment({ att }: { att: EvidenceMessage["attachments"][number]; }) {
    const [src, setSrc] = useState<string | null>(null);

    useEffect(() => {
        if (!att.stored) return;
        call<{ mime: string; base64: string; } | null>("attachment", { id: att.id })
            .then(a => a && setSrc(`data:${a.mime};base64,${a.base64}`), () => { });
    }, [att.id]);

    if (!src) return <div className="muted small">📎 {att.filename}{att.stored ? "" : " (non stockée)"}</div>;
    if (att.mime.startsWith("image/")) return <img className="attachment" src={src} alt={att.filename} />;
    if (att.mime.startsWith("video/")) return <video className="attachment" src={src} controls />;
    return <a className="small" href={src} download={att.filename}>📎 {att.filename}</a>;
}

function Card({ e, notify }: { e: Evidence; notify(text: string): void; }) {
    const [expanded, setExpanded] = useState(false);
    const messages = expanded ? e.messages : e.messages.filter(m => m.target);

    async function inDiscord(method: string, params: unknown) {
        api.setMode("bubble");
        try {
            await call(method, params);
        } catch (err) {
            api.setMode("panel");
            notify((err as Error).message);
        }
    }

    return (
        <div className="card">
            <div className="row">
                <span className="muted small">{e.channel} · {formatDate(e.createdAt)}</span>
                {e.deleted && <span className="badge badge-danger">Supprimé</span>}
            </div>
            <div className="messages">
                {messages.map(m => (
                    <div key={m.id} className={`message ${m.target ? "message-target" : ""} ${m.deleted ? "message-deleted" : ""}`}>
                        <div className="small"><span className="muted">{time(m.timestamp)}</span> <strong>{m.authorName}</strong>{m.edited && <span className="muted"> (modifié)</span>}</div>
                        {m.content && <div className="message-content">{m.content}</div>}
                        {expanded && m.attachments.map(a => <Attachment key={a.id} att={a} />)}
                        {!expanded && m.attachments.length > 0 && <div className="muted small">📎 {m.attachments.length} pièce(s) jointe(s)</div>}
                    </div>
                ))}
            </div>
            <div className="buttons">
                <button className="link" onClick={() => setExpanded(!expanded)}>
                    {expanded ? "▾ Masquer le contexte" : `▸ Contexte et fichiers (${e.messages.length} messages)`}
                </button>
                <span className="grow" />
                <button onClick={() => inDiscord("jump", { channelId: e.channelId, messageId: e.messageId })}>↗ Message</button>
                <button onClick={() => call<boolean>("sendEvidence", { id: e.id }).then(
                    sent => notify(sent ? "Preuve envoyée au salon des preuves." : "Aucun salon de preuves configuré dans ModSight."),
                    err => notify(err.message)
                )}>Envoyer au salon</button>
            </div>
        </div>
    );
}

export function EvidenceTab({ evidence, notify }: { evidence: Evidence[]; notify(text: string): void; }) {
    if (!evidence.length) return <div className="empty small">Aucune preuve pour ce membre. Dans Discord : clic droit sur un message → « Capturer comme preuve ».</div>;
    return <div className="list">{evidence.map(e => <Card key={e.id} e={e} notify={notify} />)}</div>;
}
