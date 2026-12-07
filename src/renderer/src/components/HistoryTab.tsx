import { call, formatDate, Sanction, SanctionStatus } from "../api";

const STATUSES: [SanctionStatus, string][] = [
    ["pending", "En attente"],
    ["approved", "Validée"],
    ["rejected", "Refusée"]
];

export function HistoryTab({ sanctions, notify }: { sanctions: Sanction[]; notify(text: string): void; }) {
    if (!sanctions.length) return <div className="empty small">Aucune sanction enregistrée pour ce membre.</div>;

    return (
        <div className="list">
            {sanctions.map(s => (
                <div key={s.id} className="card" style={{ borderLeftColor: s.color }}>
                    <div className="row">
                        <strong>{s.categoryName}</strong>
                        {s.level && <span className="muted">{s.level === 1 ? "1re" : `${s.level}ᵉ`} fois</span>}
                        <span className="grow" />
                        <span className="muted small">{formatDate(s.createdAt)}</span>
                    </div>
                    <div className="small">
                        {s.actionName && <>→ {s.actionName}{s.duration ? ` ${s.duration}` : ""}</>}
                        {s.reason && <span className="muted"> · {s.reason}</span>}
                    </div>
                    {s.command && <code className="code-inline">{s.command}</code>}
                    <div className="status-pills">
                        {STATUSES.map(([status, label]) => (
                            <button
                                key={status}
                                className={`status status-${status} ${s.status === status ? "status-on" : ""}`}
                                onClick={() => call("setSanctionStatus", { id: s.id, status }).catch(e => notify(e.message))}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
