import { useEffect, useState } from "react";

import { api, call, daysSince, Evidence, formatDay, Member, Sanction, Target } from "../api";
import { EvidenceTab } from "./EvidenceTab";
import { HistoryTab } from "./HistoryTab";
import { SanctionTab } from "./SanctionTab";

type Tab = "sanction" | "history" | "evidence";

interface Props {
    target: Target;
    revision: number;
    notify(text: string): void;
}

export function MemberView({ target, revision, notify }: Props) {
    const { userId } = target;
    const [member, setMember] = useState<Member | null>(null);
    const [sanctions, setSanctions] = useState<Sanction[]>([]);
    const [evidence, setEvidence] = useState<Evidence[]>([]);
    const [tab, setTab] = useState<Tab>("sanction");
    const [watchReason, setWatchReason] = useState<string | null>(null);

    useEffect(() => {
        call<Member>("member", { userId }).then(setMember, e => notify(e.message));
        call<Sanction[]>("sanctions", { userId }).then(setSanctions, () => { });
        call<Evidence[]>("evidence", { userId }).then(setEvidence, () => { });
    }, [userId, revision]);

    /** Action qui passe la main à Discord : la pastille se replie pour ne pas cacher Discord */
    async function inDiscord(method: string, params: unknown) {
        api.setMode("bubble");
        try {
            await call(method, params);
        } catch (e) {
            api.setMode("panel");
            notify((e as Error).message);
        }
    }

    async function toggleWatch() {
        if (member?.watched) {
            await call("unwatch", { userId });
            notify("Membre retiré de la surveillance.");
        } else if (watchReason === null) setWatchReason("");
        else {
            await call("watch", { userId, reason: watchReason.trim() });
            setWatchReason(null);
            notify("Membre ajouté à la surveillance.");
        }
    }

    if (!member) return <div className="muted">Chargement…</div>;
    const age = daysSince(member.createdAt);

    return (
        <>
            <div className="member">
                <img className="avatar" src={member.avatar} alt="" />
                <div className="member-info">
                    <div className="member-name">
                        {member.displayName}
                        {member.username && member.username !== member.displayName && <span className="muted"> @{member.username}</span>}
                        {member.bot && <span className="badge">BOT</span>}
                    </div>
                    <button className="link mono" title="Copier l'ID" onClick={() => { api.copy(member.id); notify("ID copié."); }}>{member.id}</button>
                    <div className="badges">
                        <span className={`badge ${age < 30 ? "badge-danger" : ""}`}>Compte : {age} j</span>
                        <span className="badge">{member.inGuild ? `Arrivé : ${member.joinedAt ? formatDay(member.joinedAt) : "?"}` : "Pas sur le serveur"}</span>
                        <span className={`badge ${member.recidive ? "badge-warning" : ""}`}>Récidive : {member.recidive}</span>
                        {member.pending > 0 && <span className="badge">{member.pending} en attente</span>}
                        {member.timeoutUntil && member.timeoutUntil > Date.now() && <span className="badge badge-danger">Exclu jusqu'au {formatDay(member.timeoutUntil)}</span>}
                        {member.watched && <span className="badge badge-watch" title={member.watched.reason}>👁 Surveillé</span>}
                        {member.voice && <span className="badge badge-voice">🔊 {member.voice.name}</span>}
                    </div>
                    {member.roles.length > 0 && (
                        <div className="roles">
                            {member.roles.slice(0, 8).map(r => (
                                <span key={r.id} className="role" style={{ borderColor: r.color ?? undefined }}>{r.name}</span>
                            ))}
                            {member.roles.length > 8 && <span className="muted">+{member.roles.length - 8}</span>}
                        </div>
                    )}
                </div>
            </div>

            <div className="actions">
                <button onClick={() => inDiscord("openModView", { userId })} title="Ouvre la Mod View de Discord sur l'historique des messages">💬 Messages</button>
                <button onClick={() => inDiscord("openProfile", { userId })}>👤 Profil</button>
                {target.messageId && target.channelId && (
                    <button onClick={() => inDiscord("jump", { channelId: target.channelId, messageId: target.messageId })}>↗ Message</button>
                )}
                <button onClick={() => toggleWatch().catch(e => notify(e.message))}>{member.watched ? "Ne plus surveiller" : "👁 Surveiller"}</button>
            </div>
            {watchReason !== null && !member.watched && (
                <form className="search" onSubmit={e => { e.preventDefault(); void toggleWatch(); }}>
                    <input autoFocus placeholder="Raison de la surveillance (facultatif)" value={watchReason} onChange={e => setWatchReason(e.target.value)} />
                    <button type="submit">Surveiller</button>
                </form>
            )}
            {member.watched?.reason && <div className="muted small">Surveillé : {member.watched.reason}</div>}

            <nav className="tabs">
                <button className={tab === "sanction" ? "tab-on" : ""} onClick={() => setTab("sanction")}>Sanction</button>
                <button className={tab === "history" ? "tab-on" : ""} onClick={() => setTab("history")}>Historique ({sanctions.length})</button>
                <button className={tab === "evidence" ? "tab-on" : ""} onClick={() => setTab("evidence")}>Preuves ({evidence.length})</button>
            </nav>

            {tab === "sanction" && <SanctionTab target={target} evidence={evidence} revision={revision} notify={notify} />}
            {tab === "history" && <HistoryTab sanctions={sanctions} notify={notify} />}
            {tab === "evidence" && <EvidenceTab evidence={evidence} notify={notify} />}
        </>
    );
}
