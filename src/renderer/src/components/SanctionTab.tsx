import { CSSProperties, useEffect, useState } from "react";

import { api, call, Evidence, Motifs, Preview, SanctionInput, Target } from "../api";

interface Props {
    target: Target;
    evidence: Evidence[];
    revision: number;
    notify(text: string): void;
}

export function SanctionTab({ target, evidence, revision, notify }: Props) {
    const [motifs, setMotifs] = useState<Motifs | null>(null);
    const [query, setQuery] = useState("");
    const [categoryId, setCategoryId] = useState("");
    const [level, setLevel] = useState<number | null>(null);
    const [duration, setDuration] = useState<string | null>(null);
    const [reason, setReason] = useState<string | null>(null);
    const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
    const [capture, setCapture] = useState<boolean | null>(null);
    const [preview, setPreview] = useState<Preview | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        call<Motifs>("motifs").then(setMotifs, e => notify(e.message));
    }, [revision]);

    const origin = target.messageId && target.channelId ? { id: target.messageId, channelId: target.channelId } : undefined;
    const input: SanctionInput = { userId: target.userId, categoryId, level, duration, reason, evidenceIds, origin };

    // Aperçu recalculé par le plugin à chaque choix (mêmes règles que la fenêtre de Discord)
    useEffect(() => {
        if (!categoryId) return setPreview(null);
        let cancelled = false;
        const t = setTimeout(() => {
            call<Preview>("preview", input).then(p => !cancelled && setPreview(p), e => notify(e.message));
        }, 120);
        return () => { cancelled = true; clearTimeout(t); };
    }, [categoryId, level, duration, reason, evidenceIds.join(), revision]);

    function selectMotif(id: string) {
        setCategoryId(id);
        setLevel(null);
        setDuration(null);
        setReason(null);
        setCapture(null);
    }

    const shouldCapture = (capture ?? preview?.autoCapture ?? false) && !!preview?.captureSource;

    async function insert() {
        setBusy(true);
        // La pastille se replie : Discord passe devant avec #sanction ouvert
        api.setMode("bubble");
        try {
            const res = await call<{ inserted: boolean; }>("insert", { input, capture: shouldCapture });
            if (!res.inserted && preview?.command) {
                api.setMode("panel");
                notify("La commande n'a pas pu être collée : elle est dans le presse-papier.");
            }
        } catch (e) {
            api.setMode("panel");
            notify((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function copy(what: "command" | "report") {
        try {
            api.copy(await call<string>("copy", { input, what }));
            notify(what === "report" ? "Rapport copié." : "Commande copiée.");
        } catch (e) {
            notify((e as Error).message);
        }
    }

    if (!motifs) return <div className="muted">Chargement des motifs…</div>;
    const q = query.trim().toLowerCase();
    const shown = q ? motifs.categories.filter(c => c.name.toLowerCase().includes(q)) : motifs.categories;
    const slashError = preview?.slash && !preview.slash.ok ? preview.slash.error : null;

    return (
        <div className="sanction">
            <input placeholder="Rechercher un motif" value={query} onChange={e => setQuery(e.target.value)} />
            <div className="pills">
                {shown.map(c => (
                    <button
                        key={c.id}
                        className={`pill ${c.id === categoryId ? "pill-on" : ""}`}
                        style={{ "--pill": c.color } as CSSProperties}
                        onClick={() => selectMotif(c.id)}
                    >
                        {c.emoji} {c.name}
                    </button>
                ))}
                {shown.length === 0 && <span className="muted">Aucun motif ne correspond.</span>}
            </div>

            {preview && (
                <>
                    {preview.hint && <div className="notice">{preview.hint}</div>}
                    <div className="label">
                        Palier <span className="muted">{preview.priorForMotif ? `${preview.priorForMotif} sanction(s) validée(s) pour ce motif` : "aucune sanction validée pour ce motif"}</span>
                    </div>
                    <div className="pills">
                        {preview.levels.map(l => (
                            <button
                                key={l.level}
                                className={`pill ${l.level === preview.level ? "pill-on" : ""}`}
                                onClick={() => { setLevel(l.level === preview.plannedLevel ? null : l.level); setDuration(null); }}
                            >
                                {l.level === preview.plannedLevel && "★ "}{l.label} · {l.action}{l.duration ? ` ${l.duration}` : ""}
                            </button>
                        ))}
                    </div>
                    <div className="muted small">★ palier prévu par le guide. {preview.stepLabel}{preview.missingAction ? " · action introuvable, vérifie les réglages" : ""}</div>
                    {preview.note && <div className="notice">{preview.note}</div>}

                    <div className="grid-2">
                        <label>Durée<input placeholder="Aucune" value={duration ?? preview.duration} onChange={e => setDuration(e.target.value)} /></label>
                        <label>Raison<input value={reason ?? preview.reason} onChange={e => setReason(e.target.value)} /></label>
                    </div>

                    {evidence.length > 0 && (
                        <>
                            <div className="label">Preuves à joindre</div>
                            <div className="checks">
                                {evidence.map(e => {
                                    const m = e.messages.find(x => x.target) ?? e.messages[0];
                                    return (
                                        <label key={e.id} className="check">
                                            <input
                                                type="checkbox"
                                                checked={evidenceIds.includes(e.id)}
                                                onChange={ev => setEvidenceIds(ev.target.checked ? [...evidenceIds, e.id] : evidenceIds.filter(id => id !== e.id))}
                                            />
                                            <span className="muted">{e.channel}</span>
                                            <span className="ellipsis">{e.deleted && "🗑 "}{m?.content || "(pièce jointe)"}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    <label className="check">
                        <input type="checkbox" checked={shouldCapture} disabled={!preview.captureSource} onChange={e => setCapture(e.target.checked)} />
                        <span>📸 Capturer automatiquement les preuves</span>
                    </label>
                    {!preview.captureSource && <div className="muted small">Aucun message à capturer : glisse le message du membre plutôt que son avatar.</div>}

                    <div className="label">{preview.action?.slash ? "Commande slash" : "Commande"}</div>
                    {slashError ? <div className="notice notice-danger">{slashError}</div> : <pre className="code">{preview.command || "(aucune commande pour ce palier : suis la consigne)"}</pre>}
                    {preview.slash?.ok && preview.slash.skipped.length > 0 && (
                        <div className="notice">À remplir à la main dans Discord : {preview.slash.skipped.join(", ")}</div>
                    )}

                    <details>
                        <summary>Aperçu du rapport</summary>
                        <pre className="code">{preview.report}</pre>
                    </details>

                    <div className="buttons">
                        <button className="primary" disabled={busy || !preview.command} onClick={insert}>Insérer dans Discord</button>
                        <button disabled={!preview.command || !!preview.action?.slash} onClick={() => copy("command")} title={preview.action?.slash ? "Une commande slash se colle avec « Insérer »" : ""}>Copier la commande</button>
                        <button onClick={() => copy("report")}>Copier le rapport</button>
                    </div>
                    <div className="muted small">« Insérer » met Discord au premier plan, ouvre le salon de sanction et y colle la commande. Rien n'est envoyé : vérifie, puis Entrée.</div>
                </>
            )}
        </div>
    );
}
