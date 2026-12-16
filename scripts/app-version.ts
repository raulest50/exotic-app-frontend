import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import {
    appVersionCommitMessage, appVersionDate, appVersionLabel, appVersionOriginLabel, DEV_APP_VERSION_PATH,
    emptyAppVersion, formatAppVersionDate, normalizeAppVersion, type AppVersion,
} from "../src/utils/appVersion.ts";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));
const GIT_TIMEOUT_MS = 1_500;

async function gitOutput(root: string, args: string[]): Promise<string | null> {
    return new Promise((resolve) => {
        execFile("git", ["-C", root, ...args], {
            timeout: GIT_TIMEOUT_MS, maxBuffer: 65_536, windowsHide: true, encoding: "utf8",
        }, (error, stdout) => resolve(error ? null : stdout.trim()));
    });
}

function decodedCommitMessage(value: string): string | null {
    if (value.length > 43692 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) return null;
    return appVersionCommitMessage(Buffer.from(value, "base64").toString("utf8"));
}

export async function readAppVersion({
    root = projectRoot, env = process.env, development = false, building = false,
}: {
    root?: string;
    env?: Record<string, string | undefined>;
    development?: boolean;
    building?: boolean;
} = {}): Promise<AppVersion> {
    const declaredOrigin = env.EXOTIC_VERSION_ORIGIN;
    const useGit = development || (!env.EXOTIC_SOURCE_REVISION && declaredOrigin !== "github-actions");
    const [commit, status] = useGit ? await Promise.all([
        gitOutput(root, ["log", "-1", "--format=%H%n%cI"]),
        gitOutput(root, ["status", "--porcelain", "--untracked-files=normal"]),
    ]) : [null, null];
    const [gitRevision, gitCommittedAt] = commit?.split(/\r?\n/) ?? [];
    const origin = development ? "development"
        : declaredOrigin === "github-actions" || declaredOrigin === "manual" || declaredOrigin === "unknown"
            ? declaredOrigin : gitRevision ? "manual" : "unknown";
    const metadata = normalizeAppVersion({
        component: "frontend",
        origin,
        revision: development ? gitRevision : env.EXOTIC_SOURCE_REVISION || gitRevision,
        committedAt: development || !env.EXOTIC_SOURCE_REVISION ? gitCommittedAt : env.EXOTIC_SOURCE_COMMITTED_AT,
        builtAt: development ? null : appVersionDate(env.EXOTIC_BUILT_AT) || (building ? new Date().toISOString() : null),
        dirty: development || useGit ? (status === null ? null : status !== "")
            : env.EXOTIC_SOURCE_DIRTY === "true" ? true : env.EXOTIC_SOURCE_DIRTY === "false" ? false : null,
        ciRunNumber: development ? null : env.EXOTIC_CI_RUN_NUMBER,
        ciRunId: development ? null : env.EXOTIC_CI_RUN_ID,
        ciRunAttempt: development ? null : env.EXOTIC_CI_RUN_ATTEMPT,
        buildRunId: development ? null : env.EXOTIC_BUILD_RUN_ID,
        buildRunAttempt: development ? null : env.EXOTIC_BUILD_RUN_ATTEMPT,
    }, "frontend");
    if (metadata.revision) {
        const encoded = !development && env.EXOTIC_SOURCE_REVISION?.toLowerCase() === metadata.revision
            ? env.EXOTIC_SOURCE_COMMIT_MESSAGE_BASE64 : undefined;
        metadata.commitMessage = encoded !== undefined
            ? decodedCommitMessage(encoded)
            : appVersionCommitMessage(await gitOutput(root, ["show", "-s", "--format=%B", metadata.revision]));
    }
    return metadata;
}

// Git is read only when this development-only endpoint is requested. A brief
// shared cache avoids duplicate subprocesses, including StrictMode requests.
export function appVersionDevPlugin(root = projectRoot): Plugin {
    let cached: AppVersion | null = null;
    let expiresAt = 0;
    let pending: Promise<AppVersion> | null = null;
    const read = () => {
        if (cached && Date.now() < expiresAt) return Promise.resolve(cached);
        pending ??= readAppVersion({ root, development: true })
            .catch(() => emptyAppVersion("frontend", "development"))
            .then((version) => {
                cached = version;
                expiresAt = Date.now() + 2_000;
                pending = null;
                return version;
            });
        return pending;
    };
    return {
        name: "exotic-app-version-dev",
        apply: "serve",
        configureServer(server) {
            server.middlewares.use((request, response, next) => {
                const pathname = request.url?.split("?")[0];
                const prefixedPath = `${server.config.base.replace(/\/$/, "")}${DEV_APP_VERSION_PATH}`;
                if (pathname !== DEV_APP_VERSION_PATH && pathname !== prefixedPath) return next();
                response.setHeader("Cache-Control", "no-store");
                response.setHeader("Content-Type", "application/json; charset=utf-8");
                if (request.method !== "GET") {
                    response.setHeader("Allow", "GET");
                    response.statusCode = 405;
                    response.end("{}");
                    return;
                }
                void read().then((version) => {
                    response.statusCode = 200;
                    response.end(JSON.stringify(version));
                });
            });
        },
    };
}

// Bun's import.meta.main is false when Vite imports this collector.
if ((import.meta as ImportMeta & { main?: boolean }).main) {
    const flags = process.argv.slice(2);
    if (flags.some((flag) => flag !== "--json")) {
        console.error("Uso: bun run version:info [--json]");
        process.exitCode = 2;
    } else {
        const version = await readAppVersion();
        if (flags.includes("--json")) {
            console.log(JSON.stringify(version, null, 2));
        } else {
            console.log([
                `${appVersionLabel(version)} · ${appVersionOriginLabel(version.origin)}`,
                `Commit: ${version.revision ?? "No disponible"}`,
                `Mensaje del commit: ${version.commitMessage ?? "No disponible"}`,
                `Fecha del commit (America/Bogota): ${formatAppVersionDate(version.committedAt)}`,
                `Compilación (America/Bogota): ${formatAppVersionDate(version.builtAt)}`,
                `Cambios locales: ${version.dirty === null ? "No disponible" : version.dirty ? "Sí" : "No detectados"}`,
                `CI de origen: ${version.ciRunNumber ? `b${version.ciRunNumber}` : "No disponible"}`,
                `Corrida CI / intento: ${version.ciRunId ?? "—"} / ${version.ciRunAttempt ?? "—"}`,
                `Corrida de build / intento: ${version.buildRunId ?? "—"} / ${version.buildRunAttempt ?? "—"}`,
                "Consulta informativa: no compila ni consulta GitHub.",
            ].join("\n"));
        }
    }
}
