export type AppVersionComponent = "frontend" | "backend";
export type AppVersionOrigin = "github-actions" | "development" | "manual" | "unknown";

export interface AppVersion {
    component: AppVersionComponent;
    origin: AppVersionOrigin;
    revision: string | null;
    commitMessage: string | null;
    committedAt: string | null;
    builtAt: string | null;
    dirty: boolean | null;
    ciRunNumber: string | null;
    ciRunId: string | null;
    ciRunAttempt: string | null;
    buildRunId: string | null;
    buildRunAttempt: string | null;
}

export const DEV_APP_VERSION_PATH = "/__exotic/app-version";

export function emptyAppVersion(component: AppVersionComponent, origin: AppVersionOrigin = "unknown"): AppVersion {
    return {
        component, origin, revision: null, commitMessage: null, committedAt: null, builtAt: null, dirty: null,
        ciRunNumber: null, ciRunId: null, ciRunAttempt: null, buildRunId: null, buildRunAttempt: null,
    };
}

function optionalString(value: unknown): string | null {
    return typeof value === "string" && value.length <= 128 ? value.trim() || null : null;
}

function positiveInteger(value: unknown): string | null {
    const text = optionalString(value);
    return text && /^[1-9]\d{0,19}$/.test(text) ? text : null;
}

export function appVersionCommitMessage(value: unknown): string | null {
    if (typeof value !== "string" || value.length > 8192) return null;
    const message = value.replace(/\r\n?/g, "\n").trim();
    const invalidControl = Array.from(message).some((character) => {
        const code = character.charCodeAt(0);
        return (code < 32 && code !== 9 && code !== 10) || code === 127;
    });
    return message && !invalidControl ? message : null;
}

export function appVersionDate(value: unknown): string | null {
    const text = optionalString(value);
    if (!text || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(text)) return null;
    const milliseconds = Date.parse(text);
    const day = Date.parse(`${text.slice(0, 10)}T00:00:00Z`);
    if (!Number.isFinite(milliseconds) || !Number.isFinite(day)) return null;
    return new Date(day).toISOString().slice(0, 10) === text.slice(0, 10) ? text : null;
}

// This module is also imported by the build collector. Keep it independent of
// browser globals, import.meta.env and the injected frontend build constant.
export function normalizeAppVersion(value: unknown, component: AppVersionComponent): AppVersion {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return emptyAppVersion(component);
    const input = value as Record<string, unknown>;
    if (input.component !== component) return emptyAppVersion(component);
    const origin = input.origin === "github-actions" || input.origin === "development" || input.origin === "manual"
        ? input.origin : "unknown";
    const revision = optionalString(input.revision);
    const validRevision = revision && /^(?:[a-f\d]{40}|[a-f\d]{64})$/i.test(revision) ? revision.toLowerCase() : null;
    return {
        component,
        origin,
        revision: validRevision,
        commitMessage: validRevision ? appVersionCommitMessage(input.commitMessage) : null,
        committedAt: appVersionDate(input.committedAt),
        builtAt: appVersionDate(input.builtAt),
        dirty: typeof input.dirty === "boolean" ? input.dirty : null,
        ciRunNumber: positiveInteger(input.ciRunNumber),
        ciRunId: positiveInteger(input.ciRunId),
        ciRunAttempt: positiveInteger(input.ciRunAttempt),
        buildRunId: positiveInteger(input.buildRunId),
        buildRunAttempt: positiveInteger(input.buildRunAttempt),
    };
}

export function appVersionLabel(version: AppVersion): string {
    const component = version.component === "frontend" ? "Front" : "Back";
    if (version.origin === "development") return `${component} dev`;
    if (version.origin === "github-actions" && version.ciRunNumber) return `${component} b${version.ciRunNumber}`;
    if (version.origin === "manual") return `${component} manual`;
    return `${component} —`;
}

export function appVersionOriginLabel(origin: AppVersionOrigin): string {
    return {
        "github-actions": "GitHub Actions",
        development: "Desarrollo local",
        manual: "Compilación manual / local",
        unknown: "No disponible",
    }[origin];
}

export function formatAppVersionDate(value: string | null): string {
    const date = appVersionDate(value);
    if (!date) return "No disponible";
    try {
        return new Intl.DateTimeFormat("es-CO", {
            timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "medium", hour12: false,
        }).format(new Date(date));
    } catch {
        return "No disponible";
    }
}
