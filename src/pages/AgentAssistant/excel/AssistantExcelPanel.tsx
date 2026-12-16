import { useId } from "react";
import { Box, Button, Checkbox, CloseButton, Dialog, Field, NativeSelect, Portal, Stack, Text } from "@chakra-ui/react";
import { LuDownload } from "react-icons/lu";
import type { ExcelExport } from "./types";
import type { useAssistantExcel } from "./useAssistantExcel";

const running = (value: ExcelExport | null) => !!value && (value.state === "QUEUED" || value.state === "RUNNING");
type PanelProps = { model: ReturnType<typeof useAssistantExcel>; disabled: boolean; preview: boolean };
const fieldLabels: Record<string, string> = { producto_id: "Código de producto", proveedor_id: "Identificación del proveedor", nombre: "Nombre", lote_numero: "Número de lote" };
const fieldLabel = (value: string) => fieldLabels[value] ?? value.replace(/_/g, " ");

/** Mapping is available after upload and does not occupy the empty chat. */
export function AssistantExcelSettings({ model, disabled, preview, finalFocusEl }: PanelProps & { finalFocusEl?: () => HTMLElement | null }) {
    const id = useId();
    const blocked = preview || disabled || !!model.phase;
    const previewRows = model.sheet ? [...(model.hasHeader ? [] : [model.sheet.firstRow]), ...model.sheet.preview].slice(0, 5) : [];
    if (!model.attachment) return null;
    return (
        <Dialog.Root open={model.expanded} onOpenChange={({ open }) => model.setExpanded(open)} placement="center" size="sm" scrollBehavior="inside" finalFocusEl={finalFocusEl} lazyMount unmountOnExit>
            <Portal><Dialog.Backdrop /><Dialog.Positioner p="3"><Dialog.Content maxH="80dvh">
                <Dialog.Header pe="12" flexDirection="column" alignItems="stretch" gap="1"><Dialog.Title>Configurar lista de Excel</Dialog.Title>
                    <Dialog.Description>Elige dónde buscar los valores de esta lista. La búsqueda usa coincidencias exactas.</Dialog.Description>
                </Dialog.Header>
                <Dialog.CloseTrigger asChild><CloseButton aria-label="Cerrar configuración del Excel" /></Dialog.CloseTrigger>
                <Dialog.Body><Stack gap="3" fontSize="sm">
                    <Text fontWeight="600" overflowWrap="anywhere">{model.attachment.name}</Text>
                    <Field.Root disabled={blocked}>
                        <Field.Label htmlFor={`${id}-sheet`}>Hoja</Field.Label>
                        <NativeSelect.Root size="sm" w="full" disabled={blocked}><NativeSelect.Field id={`${id}-sheet`} value={model.sheetIndex} onChange={(event) => model.changeSheet(Number(event.target.value))}>
                            {model.attachment.sheets.map((sheet) => <option key={sheet.index} value={sheet.index}>{sheet.name}</option>)}
                        </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root>
                    </Field.Root>
                    <Field.Root disabled={blocked}>
                        <Field.Label htmlFor={`${id}-column`}>Columna con los valores para buscar</Field.Label>
                        <NativeSelect.Root size="sm" w="full" disabled={blocked || !model.sheet?.headers.length}><NativeSelect.Field id={`${id}-column`} value={model.columnIndex} onChange={(event) => model.setColumnIndex(Number(event.target.value))}>
                            {!model.sheet?.headers.length && <option value={0}>Esta hoja no contiene columnas</option>}
                            {model.sheet?.headers.map((header, index) => <option key={index} value={index}>{index + 1}. {header || `Columna ${index + 1}`}</option>)}
                        </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root>
                    </Field.Root>
                    <Checkbox.Root checked={model.hasHeader} disabled={blocked} onCheckedChange={({ checked }) => model.setHasHeader(checked === true)} size="sm">
                        <Checkbox.HiddenInput /><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control><Checkbox.Label>La primera fila contiene encabezados</Checkbox.Label>
                    </Checkbox.Root>
                    <Field.Root disabled={blocked}>
                        <Field.Label htmlFor={`${id}-table`}>Buscar en</Field.Label>
                        <NativeSelect.Root size="sm" w="full" disabled={blocked}><NativeSelect.Field id={`${id}-table`} value={model.table} onChange={(event) => model.changeTable(event.target.value)}>
                            {!model.capability && model.table && <option value={model.table}>Destino no disponible: vuelve a seleccionar</option>}
                            {model.capabilities?.tables.map((table) => <option key={table.table} value={table.table}>{table.label}</option>)}
                        </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root>
                    </Field.Root>
                    <Field.Root disabled={blocked}>
                        <Field.Label htmlFor={`${id}-field`}>Comparar con</Field.Label>
                        <NativeSelect.Root size="sm" w="full" disabled={blocked}><NativeSelect.Field id={`${id}-field`} value={model.field} onChange={(event) => model.setField(event.target.value)}>
                            {model.capability?.fields.map((field) => <option key={field} value={field}>{fieldLabel(field)}</option>)}
                        </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root>
                    </Field.Root>
                    <Text fontSize="xs" color="fg.muted">{model.rowCount.toLocaleString("es-CO")} filas en la selección. Un nombre puede corresponder a varios registros.</Text>
                    <Box bg="bg.muted" rounded="md" p="2" fontSize="xs" overflowWrap="anywhere">
                        <Text fontWeight="600">Vista previa de la columna</Text>
                        {previewRows.map((row, index) => <Text key={index}>{row[model.columnIndex] || "(vacío)"}</Text>)}
                    </Box>
                    <Text fontSize="xs" color="fg.muted">La lista se aplicará a tu próxima pregunta. Caduca: {new Date(model.attachment.expiresAt).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</Text>
                    {model.invalidSelection && <Text role="alert" color="fg.error">Selecciona una columna, un destino autorizado y al menos una fila.</Text>}
                </Stack></Dialog.Body>
                <Dialog.Footer><Button type="button" size="sm" disabled={model.invalidSelection || blocked} onClick={() => model.setExpanded(false)}>Listo</Button></Dialog.Footer>
            </Dialog.Content></Dialog.Positioner></Portal>
        </Dialog.Root>
    );
}

/** Export actions stay with query results, independently of the input attachment UI. */
export function AssistantExcelPanel({ model, disabled, preview }: PanelProps) {
    if (!model.operationId && !model.exportJob) return null;
    const blocked = preview || disabled || !!model.phase;
    return (
        <Box as="section" aria-label="Descarga Excel del resultado" fontSize="xs" mt="3">
            {model.operationId && <>
                <Button type="button" size="sm" variant="outline" disabled={blocked || running(model.exportJob)} onClick={() => void model.startExport()}><LuDownload aria-hidden="true" /> Preparar Excel completo</Button>
                <Text mt="2" color="fg.muted">Se consultarán los mismos filtros con datos actuales. Hasta {(model.capabilities?.maxExportRows ?? 50_000).toLocaleString("es-CO")} filas; si se supera el límite, no se publica un archivo parcial.</Text>
            </>}
            {model.exportJob && <Box role="status" aria-live="polite" mt="3">
                <Text fontWeight="600">Exportación: {model.exportJob.state === "READY" ? "lista" : model.exportJob.state === "FAILED" ? "falló" : model.exportJob.state === "CANCELLED" ? "cancelada" : model.exportJob.state === "EXPIRED" ? "caducada" : "en preparación"}</Text>
                <Text>{model.exportJob.message}</Text>
                {model.exportOperationId !== model.operationId && <Text color="fg.muted">Corresponde a una consulta anterior.</Text>}
                {model.exportJob.state === "READY" && <>
                    <Text>{model.exportJob.rowCount.toLocaleString("es-CO")} filas. Caduca: {new Date(model.exportJob.expiresAt).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</Text>
                    <Button type="button" size="sm" mt="2" disabled={blocked || Date.parse(model.exportJob.expiresAt) <= Date.now()} onClick={() => void model.download()}><LuDownload aria-hidden="true" /> {model.phase === "download" ? "Descargando…" : "Descargar Excel"}</Button>
                </>}
                {running(model.exportJob) && <Box display="flex" flexWrap="wrap" gap="2" mt="2">
                    {!model.phase && <Button type="button" size="xs" variant="outline" disabled={disabled} onClick={() => void model.resumeExport()}>Actualizar exportación</Button>}
                    <Button type="button" size="xs" variant="outline" disabled={disabled || model.phase === "cancel"} onClick={() => void model.cancelExport()}>Cancelar exportación</Button>
                </Box>}
            </Box>}
        </Box>
    );
}
