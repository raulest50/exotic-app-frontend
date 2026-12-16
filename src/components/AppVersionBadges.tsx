import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Box, Button, CloseButton, Dialog, Flex, Portal, Stack, Text } from "@chakra-ui/react";
import EndPointsURL from "../api/EndPointsURL";
import { AUTH_TOKEN_STORAGE_KEY } from "../auth/sessionLifecycle";
import { deploymentPath } from "../utils/deploymentPaths";
import {
    appVersionLabel, appVersionOriginLabel, DEV_APP_VERSION_PATH, emptyAppVersion,
    formatAppVersionDate, normalizeAppVersion, type AppVersion, type AppVersionComponent,
} from "../utils/appVersion";

type VersionLoader = (signal: AbortSignal) => Promise<unknown>;
type AppVersionBadgesProps = {
    initialFrontendVersion?: unknown;
    initialBackendVersion?: unknown;
    loadFrontendVersion?: VersionLoader | null;
    loadBackendVersion?: VersionLoader | null;
};

function compiledFrontendVersion(): AppVersion {
    if (typeof __EXOTIC_APP_VERSION__ !== "undefined") return normalizeAppVersion(__EXOTIC_APP_VERSION__, "frontend");
    return emptyAppVersion("frontend", import.meta.env.DEV ? "development" : "unknown");
}

async function fetchFrontendDevVersion(signal: AbortSignal): Promise<unknown> {
    const response = await fetch(deploymentPath(DEV_APP_VERSION_PATH), {
        signal, cache: "no-store", credentials: "omit",
    });
    return response.ok ? response.json() : null;
}

async function fetchBackendVersion(signal: AbortSignal): Promise<unknown> {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (!token) return null;
    // This optional diagnostic request must not invoke global Axios interceptors.
    const response = await fetch(`${EndPointsURL.getDomain()}/api/system/version`, {
        signal, cache: "no-store", credentials: "omit",
        headers: { Authorization: `Bearer ${token}` },
    });
    return response.ok ? response.json() : null;
}

function VersionRow({ label, children }: { label: string; children: ReactNode }) {
    return (
        <Box>
            <Text as="dt" fontSize="xs" color="app.textMuted">{label}</Text>
            <Box as="dd" fontSize="sm" overflowWrap="anywhere">{children}</Box>
        </Box>
    );
}

function runDescription(id: string | null, attempt: string | null): string {
    if (!id) return "No disponible";
    return attempt ? `${id} · intento ${attempt}` : id;
}

export function AppVersionBadges({
    initialFrontendVersion,
    initialBackendVersion,
    loadFrontendVersion = import.meta.env.DEV ? fetchFrontendDevVersion : null,
    loadBackendVersion = fetchBackendVersion,
}: AppVersionBadgesProps) {
    const [frontend, setFrontend] = useState(() => initialFrontendVersion === undefined
        ? compiledFrontendVersion() : normalizeAppVersion(initialFrontendVersion, "frontend"));
    const [backend, setBackend] = useState(() => normalizeAppVersion(initialBackendVersion, "backend"));
    const [selected, setSelected] = useState<AppVersionComponent>("frontend");
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [copyMessage, setCopyMessage] = useState("");
    const finalFocusRef = useRef<HTMLButtonElement | null>(null);
    const closeRef = useRef<HTMLButtonElement | null>(null);
    const controllerRef = useRef<AbortController | null>(null);
    const requestGeneration = useRef(0);
    const lastBackendRequest = useRef(0);
    const version = selected === "frontend" ? frontend : backend;
    const frontendDevelopment = selected === "frontend" && version.origin === "development";

    const refresh = useCallback(async (includeFrontend = false) => {
        if (!loadBackendVersion && !(includeFrontend && loadFrontendVersion)) return;
        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;
        const generation = ++requestGeneration.current;
        const timeout = window.setTimeout(() => controller.abort(), 5_000);
        if (loadBackendVersion) lastBackendRequest.current = Date.now();
        setLoading(true);
        try {
            const [backendResult, frontendResult] = await Promise.allSettled([
                loadBackendVersion ? Promise.resolve().then(() => loadBackendVersion(controller.signal)) : Promise.resolve(undefined),
                includeFrontend && loadFrontendVersion
                    ? Promise.resolve().then(() => loadFrontendVersion(controller.signal)) : Promise.resolve(undefined),
            ]);
            if (generation !== requestGeneration.current) return;
            if (loadBackendVersion) {
                setBackend(normalizeAppVersion(backendResult.status === "fulfilled" ? backendResult.value : null, "backend"));
            }
            if (includeFrontend && loadFrontendVersion) {
                const next = normalizeAppVersion(frontendResult.status === "fulfilled" ? frontendResult.value : null, "frontend");
                setFrontend(next.origin === "unknown" && import.meta.env.DEV
                    ? emptyAppVersion("frontend", "development") : next);
            }
        } finally {
            window.clearTimeout(timeout);
            if (generation === requestGeneration.current) setLoading(false);
        }
    }, [loadBackendVersion, loadFrontendVersion]);

    useEffect(() => {
        void refresh();
        const refreshVisibleBackend = () => {
            if (document.visibilityState === "visible" && Date.now() - lastBackendRequest.current >= 30_000) {
                void refresh();
            }
        };
        const interval = window.setInterval(refreshVisibleBackend, 3 * 60_000);
        window.addEventListener("focus", refreshVisibleBackend);
        document.addEventListener("visibilitychange", refreshVisibleBackend);
        return () => {
            requestGeneration.current += 1;
            controllerRef.current?.abort();
            window.clearInterval(interval);
            window.removeEventListener("focus", refreshVisibleBackend);
            document.removeEventListener("visibilitychange", refreshVisibleBackend);
        };
    }, [refresh]);

    const showDetails = (component: AppVersionComponent, trigger: HTMLButtonElement) => {
        finalFocusRef.current = trigger;
        setSelected(component);
        setCopyMessage("");
        setOpen(true);
        void refresh(true);
    };

    const copyRevision = async () => {
        if (!version.revision) return;
        try {
            if (!navigator.clipboard?.writeText) {
                setCopyMessage("Selecciona el SHA para copiarlo manualmente.");
                return;
            }
            await navigator.clipboard.writeText(version.revision);
            setCopyMessage("SHA copiado.");
        } catch {
            setCopyMessage("Selecciona el SHA para copiarlo manualmente.");
        }
    };

    return (
        <>
            <Flex gap={2} wrap="wrap" align="center" aria-label="Versiones de la aplicación">
                {[frontend, backend].map((item) => (
                    <Button
                        key={item.component}
                        size="xs"
                        variant="subtle"
                        colorPalette={item.component === "frontend" ? "blue" : "teal"}
                        rounded="full"
                        flexShrink={0}
                        fontVariantNumeric="tabular-nums"
                        aria-label={`Ver detalles de ${item.component === "frontend" ? "frontend" : "backend"}: ${appVersionLabel(item)}`}
                        aria-haspopup="dialog"
                        onClick={(event) => showDetails(item.component, event.currentTarget)}
                    >
                        {appVersionLabel(item)}
                    </Button>
                ))}
            </Flex>
            <Dialog.Root
                open={open}
                onOpenChange={({ open: nextOpen }) => { setOpen(nextOpen); setCopyMessage(""); }}
                placement="center"
                size="sm"
                scrollBehavior="inside"
                initialFocusEl={() => closeRef.current}
                finalFocusEl={() => finalFocusRef.current}
                lazyMount
                unmountOnExit
            >
                <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner p={3}>
                        <Dialog.Content maxW="28rem" maxH="calc(100dvh - 1.5rem)">
                            <Dialog.Header pe={12} pb={3} flexDirection="column" alignItems="stretch" gap={1}>
                                <Dialog.Title fontSize="lg">Versión del {selected === "frontend" ? "frontend" : "backend"}</Dialog.Title>
                                <Dialog.Description fontSize="sm">
                                    {selected === "frontend" ? "Identidad de esta sesión del frontend." : "Identidad del backend consultado."}
                                </Dialog.Description>
                            </Dialog.Header>
                            <Dialog.CloseTrigger asChild>
                                <CloseButton ref={closeRef} aria-label="Cerrar detalles de versión" size="sm" />
                            </Dialog.CloseTrigger>
                            <Dialog.Body pb={4}>
                                <Stack as="dl" gap={2}>
                                    <VersionRow label="Origen">{appVersionOriginLabel(version.origin)}</VersionRow>
                                    <VersionRow label="Versión">{appVersionLabel(version)}</VersionRow>
                                    <VersionRow label={frontendDevelopment ? "Commit consultado (HEAD)" : "Commit (SHA)"}>
                                        <Text fontFamily="mono" fontSize="xs" userSelect="all" overflowWrap="anywhere">
                                            {version.revision ?? "No disponible"}
                                        </Text>
                                        {version.revision && <Button mt={1} variant="ghost" size="xs" onClick={() => void copyRevision()}>Copiar SHA</Button>}
                                    </VersionRow>
                                    <VersionRow label="Mensaje del commit">
                                        <Text userSelect="text" whiteSpace="pre-wrap">{version.commitMessage?.split("\n", 1)[0] ?? "No disponible"}</Text>
                                        {version.commitMessage?.includes("\n") && (
                                            <Box as="details" key={`${selected}:${version.revision}`} mt={1}>
                                                <Box as="summary" fontSize="xs" cursor="pointer" color="app.textMuted" rounded="sm" _focusVisible={{ outline: "2px solid", outlineColor: "colorPalette.focusRing", outlineOffset: "2px" }}>
                                                    Ver mensaje completo
                                                </Box>
                                                <Text mt={2} whiteSpace="pre-wrap" userSelect="text">{version.commitMessage}</Text>
                                            </Box>
                                        )}
                                    </VersionRow>
                                    <VersionRow label="Fecha del commit · America/Bogota">{formatAppVersionDate(version.committedAt)}</VersionRow>
                                    <VersionRow label="Compilación · America/Bogota">
                                        {frontendDevelopment ? "No aplica en desarrollo" : formatAppVersionDate(version.builtAt)}
                                    </VersionRow>
                                    <VersionRow label={frontendDevelopment ? "Cambios locales al consultar" : "Cambios locales al compilar"}>
                                        {version.dirty === null ? "No disponible" : version.dirty ? "Hay cambios locales" : "Sin cambios detectados"}
                                    </VersionRow>
                                </Stack>
                                {version.origin === "github-actions" && (
                                    <Box as="details" mt={3}>
                                        <Box as="summary" fontSize="xs" cursor="pointer" color="app.textMuted" rounded="sm" _focusVisible={{ outline: "2px solid", outlineColor: "colorPalette.focusRing", outlineOffset: "2px" }}>
                                            Datos de CI
                                        </Box>
                                        <Stack as="dl" mt={2} gap={2}>
                                            <VersionRow label="CI del repositorio">{runDescription(version.ciRunId, version.ciRunAttempt)}</VersionRow>
                                            <VersionRow label="Pipeline de compilación">{runDescription(version.buildRunId, version.buildRunAttempt)}</VersionRow>
                                        </Stack>
                                    </Box>
                                )}
                                {frontendDevelopment && (
                                    <Text mt={3} fontSize="xs" color="app.textMuted">
                                        El commit es una referencia del repositorio. Los archivos de desarrollo pueden cambiar durante esta sesión.
                                    </Text>
                                )}
                                {selected === "backend" && version.origin === "development" && (
                                    <Text mt={3} fontSize="xs" color="app.textMuted">
                                        Corresponde a la compilación que ejecuta el backend. Los cambios posteriores del repositorio no se incluyen.
                                    </Text>
                                )}
                                <Text role="status" aria-live="polite" fontSize="xs" color="app.textMuted" mt={3}>
                                    {copyMessage || (loading ? "Consultando detalles…" : "")}
                                </Text>
                            </Dialog.Body>
                            {(loadBackendVersion || loadFrontendVersion) && (
                                <Dialog.Footer pt={0}>
                                    <Button size="sm" variant="outline" loading={loading} onClick={() => { setCopyMessage(""); void refresh(true); }}>
                                        Actualizar detalles
                                    </Button>
                                </Dialog.Footer>
                            )}
                        </Dialog.Content>
                    </Dialog.Positioner>
                </Portal>
            </Dialog.Root>
        </>
    );
}
