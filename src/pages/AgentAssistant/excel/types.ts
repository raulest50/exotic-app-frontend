/** Public contracts of the assistant's Excel submodule. No application modules are imported here. */
export type ExcelLookup = {
    attachmentId: string;
    sheetIndex: number;
    columnIndex: number;
    table: string;
    field: string;
    includeFirstRow: boolean;
};

export type ExcelSheet = {
    index: number;
    name: string;
    headers: string[];
    rowCount: number;
    preview: string[][];
    firstRow: string[];
};

export type ExcelAttachment = {
    id: string;
    name: string;
    expiresAt: string;
    sheets: ExcelSheet[];
    totalRows: number;
};

export type ExcelCapabilities = {
    tables: { table: string; label: string; fields: string[] }[];
    maxUploadBytes: number;
    maxInputRows: number;
    maxExportRows: number;
};

export type ExcelExport = {
    id: string;
    state: "QUEUED" | "RUNNING" | "READY" | "FAILED" | "CANCELLED" | "EXPIRED";
    message: string;
    rowCount: number;
    createdAt: string;
    expiresAt: string;
    fileName: string;
};

export interface AssistantExcelClient {
    capabilities(signal: AbortSignal): Promise<ExcelCapabilities>;
    upload(file: File, signal: AbortSignal): Promise<ExcelAttachment>;
    removeAttachment(id: string, signal: AbortSignal): Promise<void>;
    startExport(operationId: string, signal: AbortSignal): Promise<ExcelExport>;
    getExport(id: string, signal: AbortSignal): Promise<ExcelExport>;
    cancelExport(id: string, signal: AbortSignal): Promise<void>;
    download(id: string, signal: AbortSignal): Promise<Blob>;
    messageFor(error: unknown): string;
}
