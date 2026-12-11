import axios from "axios";
import EndPointsURL from "../../../api/EndPointsURL";
import type { AssistantExcelClient, ExcelAttachment, ExcelCapabilities, ExcelExport, ExcelSheet } from "./types";

const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;
const base = () => `${EndPointsURL.getDomain()}/agent-assistant/excel`;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, maximum = 2_000): value is string => typeof value === "string" && value.length <= maximum;
const identifier = (value: unknown): value is string => text(value, 200) && value.length > 0;
const integer = (value: unknown, maximum: number): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= maximum;
const date = (value: unknown): value is string => text(value, 100) && Number.isFinite(Date.parse(value));
const invalid = () => new Error("El servidor devolvió información de Excel que no se pudo validar.");
const cells = (value: unknown): value is string[] => Array.isArray(value) && value.length <= 50 && value.every((cell) => text(cell, 32_768));

function readCapabilities(value: unknown): ExcelCapabilities {
    if (!record(value) || !Array.isArray(value.tables) || value.tables.length > 100
        || !value.tables.every((table) => record(table) && identifier(table.table) && text(table.label, 300)
            && Array.isArray(table.fields) && table.fields.length <= 50 && table.fields.every(identifier))
        || !integer(value.maxUploadBytes, 50 * 1024 * 1024) || !value.maxUploadBytes
        || !integer(value.maxInputRows, 100_000) || !value.maxInputRows
        || !integer(value.maxExportRows, 1_000_000) || !value.maxExportRows) throw invalid();
    return value as ExcelCapabilities;
}

function sheet(value: unknown): value is ExcelSheet {
    return record(value) && integer(value.index, 100) && text(value.name, 300)
        && cells(value.headers) && integer(value.rowCount, 100_000)
        && cells(value.firstRow) && Array.isArray(value.preview) && value.preview.length <= 20
        && value.preview.every(cells);
}

function readAttachment(value: unknown): ExcelAttachment {
    if (!record(value) || !identifier(value.id) || !text(value.name, 300) || !date(value.expiresAt)
        || !integer(value.totalRows, 100_000) || !Array.isArray(value.sheets) || !value.sheets.length
        || value.sheets.length > 10 || !value.sheets.every(sheet)) throw invalid();
    return value as ExcelAttachment;
}

function readExport(value: unknown): ExcelExport {
    if (!record(value) || !identifier(value.id)
        || !["QUEUED", "RUNNING", "READY", "FAILED", "CANCELLED", "EXPIRED"].includes(String(value.state))
        || !text(value.message, 4_000) || !integer(value.rowCount, 1_000_000)
        || !date(value.createdAt) || !date(value.expiresAt) || !text(value.fileName, 300)) throw invalid();
    return value as ExcelExport;
}

function messageFor(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const body: unknown = error.response?.data;
        if ([400, 403, 404, 409, 410, 413, 415, 422, 429, 502, 503].includes(status ?? 0)
            && record(body) && text(body.detail) && body.detail.trim()) return body.detail;
        if (status === 401 || status === 403) return "La sesión caducó o se retiró el permiso para esta operación.";
        if (status === 404 || status === 410) return "El archivo o la exportación ya no están disponibles. Vuelve a preparar la solicitud.";
        return "No se pudo completar la operación de Excel. Puedes volver a consultar su estado.";
    }
    return error instanceof Error ? error.message : "No se pudo completar la operación de Excel.";
}

/** The transport adapter is the only Excel file that knows the host's HTTP configuration. */
export function createAssistantExcelClient(): AssistantExcelClient {
    return {
        async capabilities(signal) {
            const { data } = await axios.get<unknown>(`${base()}/capabilities`, { signal, timeout: 10_000 });
            return readCapabilities(data);
        },
        async upload(file, signal) {
            const form = new FormData();
            form.append("file", file);
            const { data } = await axios.post<unknown>(`${base()}/attachments`, form, { signal, timeout: 60_000 });
            return readAttachment(data);
        },
        async removeAttachment(id, signal) {
            await axios.delete(`${base()}/attachments/${encodeURIComponent(id)}`, { signal, timeout: 10_000 });
        },
        async startExport(operationId, signal) {
            const { data } = await axios.post<unknown>(`${base()}/operations/${encodeURIComponent(operationId)}/exports`, {}, { signal, timeout: 10_000 });
            return readExport(data);
        },
        async getExport(id, signal) {
            const { data } = await axios.get<unknown>(`${base()}/exports/${encodeURIComponent(id)}`, { signal, timeout: 10_000 });
            const result = readExport(data);
            if (result.id !== id) throw invalid();
            return result;
        },
        async cancelExport(id, signal) {
            await axios.delete(`${base()}/exports/${encodeURIComponent(id)}`, { signal, timeout: 10_000 });
        },
        async download(id, signal) {
            try {
                const { data } = await axios.get<Blob>(`${base()}/exports/${encodeURIComponent(id)}/download`, {
                    signal, timeout: 300_000, responseType: "blob",
                });
                if (!(data instanceof Blob) || !data.size || data.size > MAX_DOWNLOAD_BYTES
                    || data.type.includes("json") || data.type.includes("html")) throw invalid();
                return data;
            } catch (failure) {
                // Keep the HTTP status for the host's access handling while reading bounded ProblemDetail bodies.
                if (axios.isAxiosError(failure) && failure.response?.data instanceof Blob && failure.response.data.size <= 4_096) {
                    try { failure.response.data = JSON.parse(await failure.response.data.text()); } catch { /* Do not expose raw content. */ }
                }
                throw failure;
            }
        },
        messageFor,
    };
}
