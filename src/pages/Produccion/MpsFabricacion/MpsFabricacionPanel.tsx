import { useState } from "react";
import { Alert, Badge, Box, Button, Flex, Spinner, Text, VStack } from "@chakra-ui/react";
import { useAppToast } from "@/components/ui/use-app-toast";
import type { MpsOfItem, MpsOfRefreshSignal } from "./mpsFabricacionApi";
import { useMpsFabricacionProgramacion, type MpsOfDraftItem } from "./useMpsFabricacionProgramacion";
import { addLocalDays, apiError, buildSemanaMpsCodigo, formatQuantity, formatSemanaMpsDisplayDate, totalsByUnit } from "./mpsFabricacion.utils";
import MpsFabricacionWeekView from "./MpsFabricacionWeekView";
import SemanaMpsFabricacionPickerModal from "./SemanaMpsFabricacionPickerModal";
import SemiterminadoPickerMpsFabricacion from "./SemiterminadoPickerMpsFabricacion";
import MpsFabricacionObservacionesPanel from "./MpsFabricacionObservacionesPanel";
import MpsFabricacionReadonlyReviewPanel from "./MpsFabricacionReadonlyReviewPanel";
import MpsFabricacionItemOrdersModal from "./MpsFabricacionItemOrdersModal";
import MpsFabricacionLegacyView from "./legacy/MpsFabricacionLegacyView";
import { downloadMpsFabricacionPdf } from "./pdf/MpsFabricacionPdfGenerator";

export default function MpsFabricacionPanel({ operativo = false, refreshSignal, onMpsChanged }: {
    operativo?: boolean; refreshSignal?: MpsOfRefreshSignal | null; onMpsChanged?: (week: string) => void;
}) {
    const state = useMpsFabricacionProgramacion({ operativo, refreshSignal, onMpsChanged });
    const toast = useAppToast();
    const [pickerDate, setPickerDate] = useState<string | null>(null);
    const [orderItem, setOrderItem] = useState<MpsOfItem | MpsOfDraftItem | null>(null);
    const [pdfBusy, setPdfBusy] = useState(false);
    const programa = state.programa;
    const legacy = programa?.modeloProgramacion === "LEGADO_INICIO";
    const lots = state.items.reduce((total, item) => total + (Number.isInteger(item.numeroLotes) ? item.numeroLotes : 0), 0);
    const download = async () => {
        if (!programa?.id) return;
        setPdfBusy(true);
        try { await downloadMpsFabricacionPdf(programa); }
        catch (err) { toast({ title: "No se pudo generar el PDF MPS OF", description: apiError(err), status: "error" }); }
        finally { setPdfBusy(false); }
    };
    return <VStack align="stretch" gap={4}>
        <Box bg="bg.panel" rounded="md" boxShadow="sm" p={4}>
            <Flex gap={4} align="end" wrap="wrap">
                <SemanaMpsFabricacionPickerModal value={state.week} onChange={semana => state.changeWeek(semana.startDate)} isDisabled={state.loading || state.saving} operativo={operativo}
                    selectedCodigo={buildSemanaMpsCodigo(state.week)} selectedStartDate={state.week} selectedEndDate={programa?.weekEndDate ?? addLocalDays(state.week, 5)}
                    selectedMpsId={programa?.id} selectedEstado={programa?.estado} selectedFechaGeneracionOfs={programa?.fechaGeneracionOfs} modalTitle="Seleccionar semana para programación OF" />
                {!operativo && !legacy && <Button colorPalette="blue" onClick={() => void state.save()} loading={state.saving} disabled={!state.canEdit || !state.dirty || state.issues.length > 0}>{state.approved ? "Guardar cambios MPS" : "Guardar borrador"}</Button>}
                <Button variant="outline" colorPalette="purple" onClick={() => void download()} loading={pdfBusy} disabled={!programa?.id}>PDF MPS</Button>
            </Flex>
            <Flex mt={3} gap={3} align="center" wrap="wrap">
                <Badge colorPalette={programa?.id ? "blue" : "orange"}>{programa?.id ? `MPS OF #${programa.id} - ${buildSemanaMpsCodigo(state.week)} - ${programa.estado}` : "Sin MPS guardado - nueva programación para esta semana"}</Badge>
                {programa?.revisionNumero != null && <Badge>Revisión {programa.revisionNumero}</Badge>}
                {state.loading && <Badge>Cargando semana</Badge>}{state.dirty && <Badge colorPalette="orange">Cambios sin guardar</Badge>}{programa?.fechaGeneracionOfs && <Badge colorPalette="green">OF emitidas</Badge>}{state.approved && <Badge colorPalette="teal">Edición controlada</Badge>}
                {!operativo && !legacy && <Badge>Editable desde {state.editableFrom}</Badge>}
                {!legacy && <><Badge colorPalette="green">{lots} lotes</Badge>{totalsByUnit(state.items).map(([unit, value]) => <Badge key={unit} colorPalette="purple">{formatQuantity(value)} {unit}</Badge>)}</>}
            </Flex>
            {state.conflict && <Alert.Root status="warning" mt={3}><Alert.Indicator /><Alert.Description>El MPS OF fue actualizado. Sus cambios sin guardar se conservan; actualice la semana antes de guardar.</Alert.Description><Button size="sm" onClick={state.refresh} disabled={state.saving}>Actualizar</Button></Alert.Root>}
            {state.issues.length > 0 && <Alert.Root status="warning" mt={3}><Alert.Indicator /><VStack align="stretch" gap={1}>{state.issues.slice(0, 5).map(issue => <Text key={issue}>{issue}</Text>)}</VStack></Alert.Root>}
        </Box>
        {state.loading ? <Flex py={8} gap={3} justify="center"><Spinner aria-label="Cargando MPS OF" /><Text>Cargando programación semanal…</Text></Flex> : state.error ? <Alert.Root status="error"><Alert.Indicator /><Text>{state.error}</Text><Button size="sm" onClick={state.refresh}>Reintentar</Button></Alert.Root> : programa && <>
            {legacy ? <MpsFabricacionLegacyView programa={programa} /> : operativo ? <MpsFabricacionReadonlyReviewPanel programa={programa} onOpenOrders={setOrderItem} /> : <MpsFabricacionWeekView week={state.week} items={state.items} canEdit={state.canEdit} approved={state.approved} busy={state.saving} editableFrom={state.editableFrom} onAdd={setPickerDate} onUpdate={state.update} onRemove={state.remove} onOpenOrders={setOrderItem} />}
            {!operativo && <MpsFabricacionObservacionesPanel mode="programacion" mps={programa.id ? programa : null} observaciones={state.observaciones} isLoading={state.observacionesLoading} error={state.observacionesError || null} hasUnsavedChanges={state.dirty} disabled={state.saving || state.conflict || !state.canEdit} onRetry={state.refresh} onAtenderObservacion={state.attend} />}
        </>}
        <SemiterminadoPickerMpsFabricacion isOpen={pickerDate != null && !state.loading} onClose={() => setPickerDate(null)} dayLabel={pickerDate ? formatSemanaMpsDisplayDate(pickerDate) : ""} disabled={!pickerDate || !state.canAddOnDate(pickerDate)}
            alreadySelectedIds={state.items.filter(item => item.fechaEntrega === pickerDate).map(item => item.semiTerminadoId)} onSelect={selected => pickerDate ? state.add(selected, pickerDate) : false} />
        <MpsFabricacionItemOrdersModal item={orderItem} onClose={() => setOrderItem(null)} operativo={operativo} />
    </VStack>;
}
