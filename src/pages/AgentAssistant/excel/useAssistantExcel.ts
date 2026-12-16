import { useCallback, useEffect, useRef, useState } from "react";
import type { AssistantExcelClient, ExcelAttachment, ExcelCapabilities, ExcelExport, ExcelLookup } from "./types";

type ExcelOptions = {
    client: AssistantExcelClient;
    enabled: boolean;
    resetKey: number;
    operationId?: string;
    onAccessFailure: (failure: unknown) => boolean;
};

type Phase = "upload" | "remove" | "export" | "poll" | "download" | "cancel";
const running = (value: ExcelExport | null) => !!value && (value.state === "QUEUED" || value.state === "RUNNING");

function delay(signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        const aborted = () => { window.clearTimeout(timer); reject(new DOMException("Seguimiento cancelado", "AbortError")); };
        const timer = window.setTimeout(() => { signal.removeEventListener("abort", aborted); resolve(); }, 2_000);
        signal.addEventListener("abort", aborted, { once: true });
        if (signal.aborted) aborted();
    });
}

/** State stays in the submodule and survives minimizing the host chat. */
export function useAssistantExcel({ client, enabled, resetKey, operationId, onAccessFailure }: ExcelOptions) {
    const [capabilities, setCapabilities] = useState<ExcelCapabilities | null>(null);
    const [capabilitiesAttempt, setCapabilitiesAttempt] = useState(0);
    const [attachment, setAttachment] = useState<ExcelAttachment | null>(null);
    const [listExpired, setListExpired] = useState(false);
    const [sheetIndex, setSheetIndex] = useState(0);
    const [columnIndex, setColumnIndex] = useState(0);
    const [table, setTable] = useState("");
    const [field, setField] = useState("");
    const [hasHeader, setHasHeader] = useState(true);
    const [exportJob, setExportJob] = useState<ExcelExport | null>(null);
    const [exportOperationId, setExportOperationId] = useState<string | null>(null);
    const [phase, setPhase] = useState<Phase | null>(null);
    const [uploadName, setUploadName] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [expanded, setExpanded] = useState(false);
    const requests = useRef(new Set<AbortController>());
    const currentRequest = useRef<AbortController | null>(null);
    const attachmentScope = useRef(resetKey);
    const selectedTable = useRef("");
    const downloadUrls = useRef(new Set<string>());

    const showError = useCallback((failure: unknown) => {
        if (!onAccessFailure(failure)) setError(client.messageFor(failure));
    }, [client, onAccessFailure]);

    useEffect(() => {
        const active = requests.current;
        const urls = downloadUrls.current;
        active.forEach((request) => request.abort());
        currentRequest.current = null;
        attachmentScope.current = resetKey;
        setAttachment(null);
        setListExpired(false);
        setCapabilities(null);
        selectedTable.current = "";
        setTable("");
        setField("");
        setExportJob(null);
        setExportOperationId(null);
        setPhase(null);
        setUploadName(null);
        setError(null);
        setNotice(null);
        return () => {
            active.forEach((request) => request.abort());
            urls.forEach((url) => URL.revokeObjectURL(url));
            urls.clear();
        };
    }, [resetKey]);

    useEffect(() => {
        if (!enabled) return;
        const request = new AbortController();
        requests.current.add(request);
        void client.capabilities(request.signal).then((next) => {
            if (request.signal.aborted) return;
            setCapabilities(next);
            if (!selectedTable.current) {
                const first = next.tables[0];
                selectedTable.current = first?.table ?? "";
                setTable(first?.table ?? "");
                setField(first?.fields[0] ?? "");
            }
        }).catch((failure: unknown) => {
            if (!request.signal.aborted) showError(failure);
        }).finally(() => requests.current.delete(request));
        return () => request.abort();
    }, [client, enabled, resetKey, capabilitiesAttempt, showError]);

    useEffect(() => {
        if (!attachment) return;
        const timer = window.setTimeout(() => {
            setAttachment(null);
            setListExpired(true);
            setNotice("El adjunto caducó. Vuelve a subir la lista antes de usarla en otra búsqueda.");
        }, Math.max(0, Date.parse(attachment.expiresAt) - Date.now()));
        return () => window.clearTimeout(timer);
    }, [attachment]);

    useEffect(() => {
        if (!exportJob || !["QUEUED", "RUNNING", "READY"].includes(exportJob.state)) return;
        const id = exportJob.id;
        const timer = window.setTimeout(() => {
            setExportJob((current) => current?.id === id
                ? { ...current, state: "EXPIRED", message: "El archivo de exportación caducó. Prepara una nueva consulta para generar otra descarga." }
                : current);
        }, Math.max(0, Date.parse(exportJob.expiresAt) - Date.now()));
        return () => window.clearTimeout(timer);
    }, [exportJob]);

    const begin = (nextPhase: Phase) => {
        if (!enabled || currentRequest.current) return null;
        const request = new AbortController();
        currentRequest.current = request;
        requests.current.add(request);
        setPhase(nextPhase);
        setError(null);
        setNotice(null);
        return request;
    };

    const finish = (request: AbortController) => {
        requests.current.delete(request);
        if (currentRequest.current === request) {
            currentRequest.current = null;
            if (!request.signal.aborted) setPhase(null);
            setUploadName(null);
        }
    };

    const upload = async (file: File) => {
        if (!capabilities || attachment) return;
        if (!file.name.toLowerCase().endsWith(".xlsx") || !file.size || file.size > capabilities.maxUploadBytes) {
            setError(`Selecciona un archivo .xlsx no vacío de hasta ${(capabilities.maxUploadBytes / 1024 / 1024).toLocaleString("es-CO")} MiB.`);
            return;
        }
        const request = begin("upload");
        if (!request) return;
        setUploadName(file.name);
        try {
            const next = await client.upload(file, request.signal);
            if (request.signal.aborted) return;
            attachmentScope.current = resetKey;
            setAttachment(next);
            setListExpired(false);
            const first = next.sheets.find((sheet) => sheet.headers.length > 0 && sheet.rowCount > 0)
                ?? next.sheets.find((sheet) => sheet.headers.length > 0) ?? next.sheets[0];
            setSheetIndex(first.index);
            setColumnIndex(0);
            setHasHeader(true);
            setExpanded(true);
        } catch (failure) { if (!request.signal.aborted) showError(failure); }
        finally { finish(request); }
    };

    const removeAttachment = async () => {
        if (!attachment) return;
        const request = begin("remove");
        if (!request) return;
        const id = attachment.id;
        // Never send a removed file reference in a subsequent chat request.
        setAttachment(null);
        setListExpired(false);
        try { await client.removeAttachment(id, request.signal); }
        catch (failure) { if (!request.signal.aborted) showError(failure); }
        finally { finish(request); }
    };

    const followExport = async (initial: ExcelExport, signal: AbortSignal) => {
        let current = initial;
        const deadline = Date.now() + 300_000;
        setExportJob(current);
        while (running(current)) {
            if (Date.now() >= deadline) {
                setNotice("El seguimiento alcanzó cinco minutos. Usa «Actualizar exportación» para continuar con el mismo trabajo.");
                return;
            }
            await delay(signal);
            current = await client.getExport(current.id, signal);
            if (signal.aborted) return;
            setExportJob(current);
        }
    };

    const startExport = async () => {
        if (!operationId) return;
        const request = begin("export");
        if (!request) return;
        try {
            const next = await client.startExport(operationId, request.signal);
            if (request.signal.aborted) return;
            setExportOperationId(operationId);
            setPhase("poll");
            await followExport(next, request.signal);
        } catch (failure) { if (!request.signal.aborted) showError(failure); }
        finally { finish(request); }
    };

    const resumeExport = async () => {
        if (!exportJob) return;
        const request = begin("poll");
        if (!request) return;
        try {
            const next = await client.getExport(exportJob.id, request.signal);
            if (!request.signal.aborted) await followExport(next, request.signal);
        } catch (failure) { if (!request.signal.aborted) showError(failure); }
        finally { finish(request); }
    };

    const cancelExport = async () => {
        if (!exportJob) return;
        if (currentRequest.current) {
            currentRequest.current.abort();
            currentRequest.current = null;
        }
        const request = begin("cancel");
        if (!request) return;
        try {
            await client.cancelExport(exportJob.id, request.signal);
            if (!request.signal.aborted) setExportJob({ ...exportJob, state: "CANCELLED", message: "Exportación cancelada." });
        } catch (failure) { if (!request.signal.aborted) showError(failure); }
        finally { finish(request); }
    };

    const download = async () => {
        if (!exportJob || exportJob.state !== "READY") return;
        const request = begin("download");
        if (!request) return;
        try {
            const blob = await client.download(exportJob.id, request.signal);
            if (request.signal.aborted) return;
            const url = URL.createObjectURL(blob);
            downloadUrls.current.add(url);
            const link = document.createElement("a");
            link.href = url;
            link.download = exportJob.fileName.replace(/[\\/\r\n]/g, "_") || "consulta-exotic.xlsx";
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => { URL.revokeObjectURL(url); downloadUrls.current.delete(url); }, 1_000);
        } catch (failure) { if (!request.signal.aborted) showError(failure); }
        finally { finish(request); }
    };

    const sheet = attachment?.sheets.find((item) => item.index === sheetIndex);
    const capability = capabilities?.tables.find((item) => item.table === table);
    const rowCount = sheet ? sheet.rowCount + (!hasHeader && sheet.firstRow.some((value) => value.trim()) ? 1 : 0) : 0;
    const lookup: ExcelLookup | undefined = attachment && sheet && capability?.fields.includes(field)
        && columnIndex >= 0 && columnIndex < sheet.headers.length && rowCount > 0
        && attachmentScope.current === resetKey && Date.parse(attachment.expiresAt) > Date.now()
        ? { attachmentId: attachment.id, sheetIndex, columnIndex, table, field, includeFirstRow: !hasHeader } : undefined;

    return {
        capabilities, attachment, sheet, sheetIndex, columnIndex, capability, table, field, hasHeader, rowCount,
        lookup, listExpired, inputBusy: phase === "upload" || phase === "remove", invalidSelection: listExpired || (!!attachment && !lookup),
        exportJob, exportOperationId, operationId, phase, uploadName, error, notice, expanded,
        setExpanded, setColumnIndex, setHasHeader,
        changeSheet: (index: number) => { setSheetIndex(index); setColumnIndex(0); },
        changeTable: (next: string) => { selectedTable.current = next; setTable(next); setField(capabilities?.tables.find((item) => item.table === next)?.fields[0] ?? ""); },
        discardExpiredList: () => { setListExpired(false); setNotice("La lista caducada se retiró. La próxima pregunta no usará un archivo."); },
        setField, upload, removeAttachment, startExport, resumeExport, cancelExport, download,
        reloadCapabilities: () => { setError(null); setCapabilitiesAttempt((current) => current + 1); },
        reportFileIssue: (message: string) => { setError(message); setNotice(null); },
    };
}
