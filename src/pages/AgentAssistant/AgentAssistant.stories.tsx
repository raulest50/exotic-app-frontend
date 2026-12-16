import { AgentAssistantPreview } from "./AgentAssistantPreview";
import { useState } from "react";
import { Box, Field, Heading, IconButton, Input, Text } from "@chakra-ui/react";
import { LuArrowUp } from "react-icons/lu";
import { AssistantExcelComposer } from "./excel/AssistantExcelComposer";
import { useAssistantExcel } from "./excel/useAssistantExcel";
import type { AssistantExcelClient } from "./excel/types";
import styles from "./AgentAssistant.module.css";

export const Presentacion = () => <AgentAssistantPreview previewRemainingPercent={72.35} />;
export const Minimizado = () => <AgentAssistantPreview initialState="collapsed" />;
export const Oculto = () => <AgentAssistantPreview initialState="hidden" />;
export const LecturaYEscritura = () => <AgentAssistantPreview canWrite />;
export const CupoBajo = () => <AgentAssistantPreview previewRemainingPercent={12.5} />;
export const CupoAgotado = () => <AgentAssistantPreview previewRemainingPercent={0} />;
export const PantallaAmplia = () => <AgentAssistantPreview initialExpanded previewRemainingPercent={72.35} />;

const demoClient: AssistantExcelClient = {
    capabilities: async () => ({ tables: [
        { table: "asistente_productos", label: "productos", fields: ["producto_id", "nombre"] },
        { table: "asistente_proveedores", label: "proveedores", fields: ["proveedor_id", "nombre"] },
    ], maxUploadBytes: 2 * 1024 * 1024, maxInputRows: 5_000, maxExportRows: 50_000 }),
    upload: async (file) => {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        return { id: `demo-${file.name}`, name: file.name, expiresAt: new Date(Date.now() + 1_200_000).toISOString(), totalRows: 3,
            sheets: [{ index: 0, name: "Productos", headers: ["Código"], firstRow: ["Código"], rowCount: 3, preview: [["000123"], ["000456"], ["000789"]] }] };
    },
    removeAttachment: async () => {},
    startExport: async () => { throw new Error("Esta demostración solo muestra los adjuntos."); },
    getExport: async () => { throw new Error("No hay exportaciones en esta demostración."); },
    cancelExport: async () => {},
    download: async () => { throw new Error("No hay descargas en esta demostración."); },
    messageFor: (failure) => failure instanceof Error ? failure.message : "No se pudo preparar el archivo.",
};
const demoAccessFailure = () => false;

export const AdjuntosEnElCompositor = () => {
    const [draft, setDraft] = useState("");
    const model = useAssistantExcel({ client: demoClient, enabled: true, resetKey: 0, onAccessFailure: demoAccessFailure });
    return <Box as="aside" w="full" maxW="440px" mx="auto" p="5">
        <Heading size="md" mb="2">Adjuntos del asistente</Heading>
        <Text fontSize="sm" color="fg.muted" mb="5">Vista aislada con datos simulados. Puedes probar el selector y arrastrar un .xlsx sin enviarlo a un servidor.</Text>
        <AssistantExcelComposer model={model} disabled={false} preview={false} className={styles.composerField}
                sendButton={<IconButton type="button" aria-label="Enviar (sin conexión en esta vista)" disabled className={styles.sendButton}><LuArrowUp aria-hidden="true" /></IconButton>}>
            <Field.Root flex="1" minW="0"><Field.Label htmlFor="excel-demo-question" srOnly>Pregunta de ejemplo</Field.Label>
                <Input id="excel-demo-question" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Escribe tu pregunta…" variant="flushed" />
            </Field.Root>
        </AssistantExcelComposer>
    </Box>;
};
