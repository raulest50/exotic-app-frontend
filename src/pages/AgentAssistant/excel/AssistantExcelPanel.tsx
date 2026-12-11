import { useId } from "react";
import { Box, Button, Checkbox, Field, Input, NativeSelect, Stack, Text } from "@chakra-ui/react";
import type { ExcelExport } from "./types";
import type { useAssistantExcel } from "./useAssistantExcel";

const running = (value: ExcelExport | null) => !!value && (value.state === "QUEUED" || value.state === "RUNNING");

type PanelProps = { model: ReturnType<typeof useAssistantExcel>; disabled: boolean; preview: boolean };
const fieldLabels: Record<string, string> = { producto_id: "Código de producto", proveedor_id: "Identificación del proveedor", nombre: "Nombre", lote_numero: "Número de lote" };
const fieldLabel = (value: string) => fieldLabels[value] ?? value.replace(/_/g, " ");

export function AssistantExcelPanel({ model, disabled, preview }: PanelProps) {
    const id = useId();
    const contentId = `${id}-content`;
    const blocked = preview || disabled || !!model.phase;
    const previewRows = model.sheet ? [...(model.hasHeader ? [] : [model.sheet.firstRow]), ...model.sheet.preview].slice(0, 5) : [];
    return (
        <Box as="section" aria-label="Excel del asistente" borderWidth="1px" borderColor="border" rounded="lg" p="3" my="3" fontSize="xs">
            <Button type="button" variant="plain" size="xs" w="full" justifyContent="space-between" onClick={() => model.setExpanded(!model.expanded)} aria-expanded={model.expanded} aria-controls={model.expanded ? contentId : undefined}>
                Excel · listas y descargas <span aria-hidden="true">{model.expanded ? "−" : "+"}</span>
            </Button>
            {model.attachment && !model.expanded && <Text mt="1" overflowWrap="anywhere">Lista adjunta: {model.attachment.name}</Text>}
            {!model.expanded && running(model.exportJob) && <Text role="status" mt="1">La exportación se está preparando.</Text>}
            {!model.expanded && model.exportJob?.state === "READY" && <Text role="status" mt="1">Excel listo para descargar.</Text>}
            {model.expanded && (
                <Stack id={contentId} gap="3" mt="2">
                    <Text color="fg.muted">Adjunta una lista para buscar en Exotic. El archivo no crea ni modifica registros de la base de datos.</Text>
                    <Text color="fg.muted">Guarda códigos e identificaciones como texto en Excel para conservar ceros iniciales y todos sus dígitos.</Text>
                    {preview && <Text color="fg.muted">Controles sin conexión en esta vista previa.</Text>}
                    {!preview && !model.capabilities && <Button type="button" size="xs" variant="outline" disabled={blocked} onClick={model.reloadCapabilities}>Actualizar opciones de Excel</Button>}
                    {model.capabilities && !model.capabilities.tables.length && <Text>No hay destinos de búsqueda habilitados para tus permisos.</Text>}
                    {model.listExpired && <Button type="button" size="xs" variant="outline" disabled={blocked} onClick={model.discardExpiredList}>Descartar lista caducada y continuar sin archivo</Button>}
                    {!model.attachment ? (
                        <Field.Root disabled={blocked || !model.capabilities?.tables.length}>
                            <Field.Label htmlFor={`${id}-file`}>Adjuntar lista de Excel (.xlsx)</Field.Label>
                            <Input id={`${id}-file`} type="file" size="sm" w="full" minW="0" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={blocked || !model.capabilities?.tables.length}
                                onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void model.upload(file); }} />
                            {model.capabilities && <Field.HelperText>Hasta {(model.capabilities.maxUploadBytes / 1024 / 1024).toLocaleString("es-CO")} MiB y {model.capabilities.maxInputRows.toLocaleString("es-CO")} filas.</Field.HelperText>}
                        </Field.Root>
                    ) : (
                        <>
                            <Box display="flex" gap="2" alignItems="center" justifyContent="space-between">
                                <Text overflowWrap="anywhere" minW="0">{model.attachment.name}</Text>
                                <Button type="button" size="xs" variant="outline" flexShrink="0" disabled={blocked} onClick={() => void model.removeAttachment()}>Quitar lista</Button>
                            </Box>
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
                            <Text>{model.rowCount.toLocaleString("es-CO")} filas disponibles en la hoja seleccionada. Las filas vacías se omiten y los criterios duplicados se consultan una vez.</Text>
                            <Box borderWidth="1px" borderColor="border" rounded="md" p="2" overflowWrap="anywhere">
                                <Text fontWeight="600">Vista previa de la columna (hasta 5 filas)</Text>
                                {previewRows.map((row, index) => <Text key={index}>{row[model.columnIndex] || "(vacío)"}</Text>)}
                            </Box>
                            <Text color="fg.muted">La búsqueda usa coincidencias exactas. Un nombre puede corresponder a varios registros. La lista se aplicará a tu próxima pregunta; revisarás la consulta antes de ejecutarla.</Text>
                            <Text color="fg.muted">El adjunto caduca: {new Date(model.attachment.expiresAt).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</Text>
                            {model.invalidSelection && <Text role="alert">Selecciona una columna, un destino autorizado y al menos una fila para usar esta lista.</Text>}
                        </>
                    )}
                    {model.operationId && (
                        <Box borderTopWidth="1px" borderColor="border" pt="3">
                            <Button type="button" size="sm" variant="outline" disabled={blocked || running(model.exportJob)} onClick={() => void model.startExport()}>Preparar Excel completo</Button>
                            <Text mt="2" color="fg.muted">La descarga vuelve a consultar con los mismos filtros y datos actuales. La tabla del chat es una vista previa. Hasta {(model.capabilities?.maxExportRows ?? 50_000).toLocaleString("es-CO")} filas; si se supera el límite, no se publica un archivo parcial.</Text>
                        </Box>
                    )}
                    {model.exportJob && (
                        <Box role="status" aria-live="polite" borderTopWidth="1px" borderColor="border" pt="3">
                            <Text fontWeight="600">Exportación: {model.exportJob.state === "READY" ? "lista" : model.exportJob.state === "FAILED" ? "falló" : model.exportJob.state === "CANCELLED" ? "cancelada" : model.exportJob.state === "EXPIRED" ? "caducada" : "en preparación"}</Text>
                            <Text>{model.exportJob.message}</Text>
                            {model.exportOperationId !== model.operationId && <Text color="fg.muted">Esta exportación corresponde a una consulta anterior.</Text>}
                            {model.exportJob.state === "READY" && <>
                                <Text>{model.exportJob.rowCount.toLocaleString("es-CO")} filas. Caduca: {new Date(model.exportJob.expiresAt).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</Text>
                                <Button type="button" size="sm" mt="2" disabled={blocked || Date.parse(model.exportJob.expiresAt) <= Date.now()} onClick={() => void model.download()}>Descargar Excel</Button>
                            </>}
                            {running(model.exportJob) && <Box display="flex" flexWrap="wrap" gap="2" mt="2">
                                {!model.phase && <Button type="button" size="xs" variant="outline" disabled={disabled} onClick={() => void model.resumeExport()}>Actualizar exportación</Button>}
                                <Button type="button" size="xs" variant="outline" disabled={disabled || model.phase === "cancel"} onClick={() => void model.cancelExport()}>Cancelar exportación</Button>
                            </Box>}
                        </Box>
                    )}
                    {model.phase && <Text role="status">{model.phase === "upload" ? "Leyendo el archivo…" : model.phase === "remove" ? "Retirando el adjunto…" : model.phase === "download" ? "Descargando el archivo…" : model.phase === "cancel" ? "Cancelando la exportación…" : "Preparando el archivo de resultados…"}</Text>}
                    {model.notice && <Text role="status">{model.notice}</Text>}
                    {model.error && <Text role="alert" color="fg.error">{model.error}</Text>}
                </Stack>
            )}
        </Box>
    );
}
