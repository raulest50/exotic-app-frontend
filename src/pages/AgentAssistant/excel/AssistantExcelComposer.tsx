import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { DragEvent, ReactNode } from "react";
import { Box, Button, IconButton, Spinner, Text } from "@chakra-ui/react";
import { LuFileSpreadsheet, LuPaperclip, LuUpload, LuX } from "react-icons/lu";
import { AssistantExcelSettings } from "./AssistantExcelPanel";
import type { useAssistantExcel } from "./useAssistantExcel";

type Props = {
    model: ReturnType<typeof useAssistantExcel>;
    disabled: boolean;
    preview: boolean;
    className: string;
    children: ReactNode;
    sendButton: ReactNode;
};

function carriesFiles(transfer: DataTransfer | null): boolean {
    return !!transfer && (Array.from(transfer.types).includes("Files")
        || Array.from(transfer.items).some((item) => item.kind === "file"));
}

/** File gestures belong to Excel; the host supplies its message input and send action. */
export function AssistantExcelComposer({ model, disabled, preview, className, children, sendButton }: Props) {
    const id = useId();
    const zone = useRef<HTMLDivElement>(null);
    const chooser = useRef<HTMLInputElement>(null);
    const attachButton = useRef<HTMLButtonElement>(null);
    const settingsButton = useRef<HTMLButtonElement>(null);
    const dragDepth = useRef(0);
    const [dragging, setDragging] = useState(false);
    const resetDrag = useCallback(() => { dragDepth.current = 0; setDragging(false); }, []);
    const blocked = preview ? "Vista previa sin conexión."
        : disabled ? "Espera a que el asistente esté disponible."
        : model.phase ? "Espera a que termine la operación de Excel."
        : model.attachment ? "Retira el archivo actual para adjuntar otro."
        : !model.capabilities ? "Preparando las opciones para adjuntar Excel."
        : !model.capabilities.tables.length ? "No tienes destinos de búsqueda habilitados."
        : "";

    useEffect(() => {
        const escape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") resetDrag(); };
        const outside = (event: globalThis.DragEvent) => {
            const region = zone.current?.closest("aside");
            if (carriesFiles(event.dataTransfer) && event.target instanceof Node
                && region?.contains(event.target) && !zone.current?.contains(event.target)) {
                event.preventDefault();
                if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
            }
            if (event.type === "drop") resetDrag();
        };
        window.addEventListener("blur", resetDrag);
        window.addEventListener("keydown", escape);
        window.addEventListener("dragover", outside);
        window.addEventListener("drop", outside);
        return () => {
            window.removeEventListener("blur", resetDrag);
            window.removeEventListener("keydown", escape);
            window.removeEventListener("dragover", outside);
            window.removeEventListener("drop", outside);
        };
    }, [resetDrag]);

    const acceptFiles = (files: File[]) => {
        if (blocked) { model.reportFileIssue(blocked); return; }
        if (files.length !== 1) { model.reportFileIssue("Adjunta un solo archivo Excel cada vez."); return; }
        void model.upload(files[0]);
    };
    const enter = (event: DragEvent<HTMLDivElement>) => {
        if (!carriesFiles(event.dataTransfer)) return;
        event.preventDefault(); event.stopPropagation();
        dragDepth.current++;
        setDragging(true);
    };
    const over = (event: DragEvent<HTMLDivElement>) => {
        if (!carriesFiles(event.dataTransfer)) return;
        event.preventDefault(); event.stopPropagation();
        event.dataTransfer.dropEffect = blocked ? "none" : "copy";
    };
    const leave = () => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (!dragDepth.current) setDragging(false);
    };
    const drop = (event: DragEvent<HTMLDivElement>) => {
        if (!carriesFiles(event.dataTransfer)) return;
        event.preventDefault(); event.stopPropagation();
        resetDrag();
        acceptFiles(Array.from(event.dataTransfer.files));
    };
    const controlsDisabled = preview || disabled || !!model.phase;
    return (
        <Box ref={zone} position="relative" w="full" minW="0" onDragEnter={enter} onDragOver={over} onDragLeave={leave} onDrop={drop}>
            {model.phase === "upload" && <Box display="flex" gap="2" alignItems="center" px="3" py="2" mb="2" rounded="lg" bg="bg.muted" role="status" aria-live="polite">
                <Spinner size="sm" flexShrink="0" /><Text fontSize="xs" overflowWrap="anywhere">Subiendo {model.uploadName || "Excel"}…</Text>
            </Box>}
            {model.attachment && <Box display="flex" gap="2" alignItems="center" px="3" py="2" mb="2" rounded="lg" borderWidth="1px" borderColor="border" bg="bg.muted">
                <LuFileSpreadsheet size={20} aria-hidden="true" />
                <Box flex="1" minW="0">
                    <Text fontSize="xs" fontWeight="600" truncate title={model.attachment.name}>{model.attachment.name}</Text>
                    <Text fontSize="xs" color="fg.muted" truncate>{model.rowCount.toLocaleString("es-CO")} filas · {model.capability?.label || "Configura el destino"}</Text>
                </Box>
                <Button ref={settingsButton} type="button" size="xs" variant="ghost" disabled={controlsDisabled} onClick={() => model.setExpanded(true)}>Configurar</Button>
                <IconButton type="button" size="xs" variant="ghost" aria-label={`Quitar ${model.attachment.name}`} title="Quitar archivo" disabled={controlsDisabled} onClick={() => void model.removeAttachment()}><LuX aria-hidden="true" /></IconButton>
            </Box>}
            <Box className={className} w="full">
                {children}
                <input ref={chooser} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={!!blocked}
                    aria-label="Seleccionar archivo Excel" onChange={(event) => {
                        const files = Array.from(event.currentTarget.files ?? []);
                        event.currentTarget.value = "";
                        if (files.length) acceptFiles(files);
                    }} />
                <IconButton ref={attachButton} type="button" variant="ghost" aria-label="Adjuntar archivo Excel" title={blocked || "Adjuntar Excel (.xlsx)"}
                    aria-describedby={`${id}-hint`} disabled={!!blocked} boxSize="38px" minW="38px" rounded="lg" flexShrink="0" onClick={() => chooser.current?.click()}>
                    <LuPaperclip size={19} aria-hidden="true" />
                </IconButton>
                {sendButton}
            </Box>
            <Text id={`${id}-hint`} srOnly>Adjunta un Excel con el botón o arrástralo al campo. Hasta 2 MiB. La carga comienza al seleccionar o soltar.</Text>
            {dragging && <Box position="absolute" inset="0" zIndex="2" pointerEvents="none" rounded="xl" borderWidth="2px" borderStyle="dashed"
                colorPalette={blocked ? "red" : "blue"} borderColor="colorPalette.solid" bg="bg.panel" display="flex" alignItems="center" justifyContent="center" gap="2" p="2" minH="48px" role="status" aria-live="polite">
                <Box as="span" flexShrink="0"><LuUpload size={20} aria-hidden="true" /></Box>
                <Text fontSize="xs" fontWeight="600" textAlign="center">{blocked || "Suelta tu Excel para adjuntarlo"}</Text>
            </Box>}
            {model.listExpired && <Box mt="2" role="status"><Text fontSize="xs" color="fg.muted">La lista adjunta caducó.</Text><Button type="button" size="xs" variant="plain" disabled={controlsDisabled} onClick={model.discardExpiredList}>Continuar sin archivo</Button></Box>}
            {model.notice && <Text mt="2" fontSize="xs" color="fg.muted" role="status">{model.notice}</Text>}
            {model.error && <Box mt="2"><Text fontSize="xs" role="alert" color="fg.error">{model.error}</Text>
                {!model.capabilities && !controlsDisabled && <Button type="button" size="xs" variant="plain" onClick={model.reloadCapabilities}>Reintentar opciones de adjuntos</Button>}
            </Box>}
            <AssistantExcelSettings model={model} disabled={disabled} preview={preview} finalFocusEl={() => settingsButton.current || attachButton.current} />
        </Box>
    );
}
