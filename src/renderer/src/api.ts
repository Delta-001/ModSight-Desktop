import type { ModSightApi } from "../../preload";

declare global {
    interface Window {
        modsight: ModSightApi;
    }
}

export const api = window.modsight;
export type Mode = "bubble" | "drop" | "panel";

export interface Target {
    userId: string;
    channelId?: string;
    messageId?: string;
}

export interface Status {
    guild: { id: string; name: string | null; } | null;
    sanctionChannel: string | null;
    me: { id: string; username: string; } | null;
}

export interface Member {
    id: string;
    username: string | null;
    displayName: string;
    avatar: string;
    bot: boolean;
    createdAt: number;
    inGuild: boolean;
    joinedAt: number | null;
    timeoutUntil: number | null;
    roles: { id: string; name: string; color: string | null; }[];
    voice: { id: string; name: string; } | null;
    watched: { reason: string; addedAt: number; lastActivity: number | null; } | null;
    recidive: number;
    pending: number;
}

export type SanctionStatus = "pending" | "approved" | "rejected";

export interface Sanction {
    id: string;
    createdAt: number;
    categoryName: string;
    color: string;
    actionName?: string;
    level?: number;
    duration: string;
    reason: string;
    command: string;
    report: string;
    status: SanctionStatus;
    evidenceIds: string[];
}

export interface EvidenceMessage {
    id: string;
    authorName: string;
    authorId: string;
    content: string;
    timestamp: number;
    target: boolean;
    edited: boolean;
    deleted: boolean;
    attachments: { id: string; filename: string; mime: string; size: number; stored: boolean; url: string; }[];
}

export interface Evidence {
    id: string;
    createdAt: number;
    channel: string;
    channelId: string;
    messageId: string;
    deleted: boolean;
    messages: EvidenceMessage[];
}

export interface Motifs {
    categories: { id: string; name: string; emoji: string; color: string; autoCapture: boolean; }[];
    actions: { id: string; name: string; emoji: string; }[];
}

export interface SanctionInput {
    userId: string;
    categoryId: string;
    level: number | null;
    duration: string | null;
    reason: string | null;
    evidenceIds: string[];
    origin?: { id: string; channelId: string; };
}

export interface Preview {
    categoryId: string | null;
    hint: string | null;
    priorForMotif: number;
    plannedLevel: number;
    level: number;
    levels: { level: number; label: string; action: string; duration: string; }[];
    stepLabel: string | null;
    note: string | null;
    action: { name: string; emoji: string; slash: boolean; } | null;
    missingAction: boolean;
    duration: string;
    reason: string;
    command: string;
    slash: { ok: true; text: string; skipped: string[]; } | { ok: false; error: string; } | null;
    report: string;
    captureSource: boolean;
    autoCapture: boolean;
}

/** Appel typé au plugin, via le processus principal */
export const call = <T>(method: string, params?: unknown) => api.rpc(method, params) as Promise<T>;

export const formatDate = (ts: number) =>
    new Date(ts).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const formatDay = (ts: number) => new Date(ts).toLocaleDateString("fr-FR");

export const daysSince = (ts: number) => Math.floor((Date.now() - ts) / 86_400_000);
