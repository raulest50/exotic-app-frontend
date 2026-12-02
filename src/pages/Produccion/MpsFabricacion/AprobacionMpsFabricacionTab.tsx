import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Alert, Badge, Box, Button, Field, Flex, Heading, Input, Spinner, Text, VStack } from "@chakra-ui/react";
import axios from "axios";
import { useAppToast } from "@/components/ui/use-app-toast";
import { getExactTabNivel, MASTER_EFFECTIVE_NIVEL } from "../../../auth/accessHelpers";
import { useAccessSnapshot } from "../../../auth/usePermissions";
import { useMasterDirectives } from "../../../context/MasterDirectivesContext";
import { BATCH_RECORD_WORKFLOW_ENABLED_DEFAULT, MASTER_DIRECTIVE_KEYS } from "../../../context/masterDirectiveConstants";
import { Modulo } from "../../Usuarios/GestionUsuarios/types";
import { aprobarMpsOf, cerrarObservacionMpsOf, consultarMpsOf, consultarObservacionesMpsOf, crearObservacionMpsOf, emitirMpsOf, type MpsOfItem, type MpsOfObservacion, type MpsOfObservacionTipo, type MpsOfPrograma, type MpsOfRefreshSignal } from "./mpsFabricacionApi";
import { activeLots, addLocalDays, apiError, buildSemanaMpsCodigo, getCurrentIsoWeekMonday } from "./mpsFabricacion.utils";
import SemanaMpsFabricacionPickerModal from "./SemanaMpsFabricacionPickerModal";
import MpsFabricacionObservacionesPanel from "./MpsFabricacionObservacionesPanel";
import MpsFabricacionReadonlyReviewPanel from "./MpsFabricacionReadonlyReviewPanel";
import MpsFabricacionItemOrdersModal from "./MpsFabricacionItemOrdersModal";
import MpsFabricacionLegacyView from "./legacy/MpsFabricacionLegacyView";
import { downloadMpsFabricacionPdf } from "./pdf/MpsFabricacionPdfGenerator";

function makeToken(): string { return String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0"); }

export default function AprobacionMpsFabricacionTab({ onMpsChanged, refreshSignal }: { onMpsChanged?: (week: string) => void; refreshSignal?: MpsOfRefreshSignal | null }) {
    const toast = useAppToast();
    const access = useAccessSnapshot();
    const directives = useMasterDirectives();
    const tokenId = useId();
    const level = access.isMasterLike ? MASTER_EFFECTIVE_NIVEL : getExactTabNivel(access.moduloAccesos, Modulo.PRODUCCION, "APROBACION_MPS_OF") ?? 0;
    const batchEnabled = !directives.loading && directives.getBooleanDirective(MASTER_DIRECTIVE_KEYS.BATCH_RECORD_WORKFLOW_ENABLED, BATCH_RECORD_WORKFLOW_ENABLED_DEFAULT);
    const [week, setWeek] = useState(getCurrentIsoWeekMonday);
    const [refresh, setRefresh] = useState(0);
    const [programa, setPrograma] = useState<MpsOfPrograma | null>(null);
    const [observaciones, setObservaciones] = useState<MpsOfObservacion[]>([]);
    const [loading, setLoading] = useState(true);
    const [observacionesLoading, setObservacionesLoading] = useState(true);
    const [error, setError] = useState("");
    const [observacionesError, setObservacionesError] = useState("");
    const [busy, setBusy] = useState(false);
    const [pdfBusy, setPdfBusy] = useState(false);
    const [conflict, setConflict] = useState(false);
    const [token, setToken] = useState(makeToken);
    const [inputToken, setInputToken] = useState("");
    const [orderItem, setOrderItem] = useState<MpsOfItem | null>(null);
    const receivedRefresh = useRef(0);
    useEffect(() => {
        if (!refreshSignal || refreshSignal.origin === "aprobacion" || refreshSignal.weekStartDate !== week || refreshSignal.sequence <= receivedRefresh.current) return;
        receivedRefresh.current = refreshSignal.sequence; setRefresh(value => value + 1);
    }, [refreshSignal, week]);
    const refreshAfterMutation = useCallback(async () => {
        const [next, observations] = await Promise.all([consultarMpsOf(week, false), consultarObservacionesMpsOf(week)]);
        setPrograma(next); setObservaciones(observations); setObservacionesError(""); setConflict(false); setToken(makeToken()); setInputToken("");
        onMpsChanged?.(week);
    }, [week, onMpsChanged]);
    useEffect(() => {
        const controller = new AbortController();
        setLoading(true); setError(""); setPrograma(null); setConflict(false); setInputToken(""); setToken(makeToken()); setOrderItem(null);
        setObservaciones([]); setObservacionesLoading(true); setObservacionesError("");
        consultarMpsOf(week, false, controller.signal).then(next => { if (!controller.signal.aborted) setPrograma(next); })
            .catch(err => { if (!controller.signal.aborted) setError(apiError(err)); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        consultarObservacionesMpsOf(week, controller.signal).then(next => { if (!controller.signal.aborted) setObservaciones(next); })
            .catch(err => { if (!controller.signal.aborted) setObservacionesError(apiError(err)); })
            .finally(() => { if (!controller.signal.aborted) setObservacionesLoading(false); });
        return () => controller.abort();
    }, [week, refresh]);
    const mutationError = (err: unknown) => {
        if (axios.isAxiosError(err) && err.response?.status === 409) setConflict(true);
        toast({ title: "No fue posible completar la acción", description: apiError(err), status: "error" });
    };
    const createObservation = async (tipo: MpsOfObservacionTipo, mensaje: string) => {
        if (!programa || busy || conflict || level < 1) throw new Error("Actualice la revisión antes de registrar la observación.");
        setBusy(true);
        try { await crearObservacionMpsOf(week, programa.version, tipo, mensaje); await refreshAfterMutation(); }
        catch (err) { mutationError(err); throw err; } finally { setBusy(false); }
    };
    const closeObservation = async (id: number) => {
        if (!programa || busy || conflict || level < 1) throw new Error("Actualice la revisión antes de aceptar la corrección.");
        setBusy(true);
        try { await cerrarObservacionMpsOf(id, programa.version); await refreshAfterMutation(); }
        catch (err) { mutationError(err); throw err; } finally { setBusy(false); }
    };
    const nominal = programa?.modeloProgramacion === "LOTES_ENTREGA";
    const active = programa ? nominal ? activeLots(programa) : programa.propuestas.filter(item => item.estado === "ACTIVO") : [];
    const emitted = active.filter(item => item.ordenFabricacionId != null).length;
    const pendingObservations = observaciones.filter(item => item.estado !== "CERRADA").length;
    const ready = !!programa?.id && !loading && !error && !busy && !conflict && level >= 1;
    const canApprove = ready && nominal && programa?.estado === "BORRADOR" && active.length > 0 && !observacionesLoading && !observacionesError && pendingObservations === 0 && programa.observacionesPendientes === 0;
    const canEmit = ready && programa?.estado === "APROBADO" && active.length > emitted && batchEnabled;
    const approve = async () => {
        if (!canApprove || inputToken !== token || !programa) return;
        setBusy(true);
        try { await aprobarMpsOf(week, programa.version); await refreshAfterMutation(); toast({ title: "MPS OF aprobado", status: "success" }); }
        catch (err) { mutationError(err); } finally { setBusy(false); }
    };
    const emit = async () => {
        if (!canEmit || !programa || !window.confirm(`¿Emitir ${active.length - emitted} órdenes de fabricación independientes?`)) return;
        setBusy(true);
        try { await emitirMpsOf(week, programa.version); await refreshAfterMutation(); toast({ title: "OF emitidas", status: "success" }); }
        catch (err) { mutationError(err); } finally { setBusy(false); }
    };
    const download = async () => {
        if (!programa?.id) return;
        setPdfBusy(true);
        try { await downloadMpsFabricacionPdf(programa); } catch (err) { mutationError(err); } finally { setPdfBusy(false); }
    };
    return <VStack align="stretch" gap={4}>
        <Box bg="bg.panel" rounded="md" boxShadow="sm" p={4}>
            <Flex gap={4} align="end" wrap="wrap"><SemanaMpsFabricacionPickerModal value={week} onChange={semana => setWeek(semana.startDate)} isDisabled={busy || loading} selectedCodigo={buildSemanaMpsCodigo(week)} selectedStartDate={week} selectedEndDate={programa?.weekEndDate ?? addLocalDays(week, 5)} selectedMpsId={programa?.id} selectedEstado={programa?.estado} selectedFechaGeneracionOfs={programa?.fechaGeneracionOfs} modalTitle="Seleccionar semana para aprobación OF" />
                <Button variant="outline" onClick={() => setRefresh(value => value + 1)} disabled={busy || loading}>Actualizar</Button><Button variant="outline" colorPalette="purple" loading={pdfBusy} disabled={!programa?.id} onClick={() => void download()}>PDF MPS</Button></Flex>
            <Heading size="md" mt={4}>Aprobación MPS OF</Heading>
            <Text fontSize="sm" color="fg.muted" mt={2}>Revise la programación y acepte las correcciones antes de aprobar y emitir las OF.</Text>
        </Box>
        {loading ? <Flex py={8} gap={3} justify="center"><Spinner aria-label="Cargando aprobación MPS OF" /><Text>Cargando revisión…</Text></Flex> : error ? <Alert.Root status="error"><Alert.Indicator /><Text>{error}</Text><Button size="sm" onClick={() => setRefresh(value => value + 1)}>Reintentar</Button></Alert.Root> : programa && <>
            <Box bg="bg.panel" rounded="md" borderWidth="1px" p={4}>
                <Flex gap={3} wrap="wrap"><Badge colorPalette="blue">{active.length} lotes previstos</Badge><Badge colorPalette="green">{emitted} OF emitidas</Badge><Badge colorPalette={pendingObservations ? "orange" : "gray"}>{pendingObservations} observaciones pendientes</Badge></Flex>
                {conflict && <Alert.Root status="warning" mt={3}><Alert.Indicator /><Text>La revisión cambió. Actualice antes de continuar.</Text></Alert.Root>}
                {programa.estado === "BORRADOR" && <Flex align="end" gap={3} wrap="wrap" mt={3}><Field.Root w={{ base: "full", md: "280px" }}><Field.Label htmlFor={tokenId}>Token de aprobación MPS OF</Field.Label><Text fontSize="sm" mb={1}>Digite {token} para habilitar la aprobación</Text><Input id={tokenId} aria-label="Token de aprobación MPS OF" value={inputToken} inputMode="numeric" maxLength={4} autoComplete="off" disabled={!canApprove} onChange={event => setInputToken(event.target.value.replace(/\D/g, "").slice(0, 4))} /></Field.Root><Button colorPalette="green" loading={busy} disabled={!canApprove || inputToken !== token} onClick={() => void approve()}>Aprobar MPS OF</Button></Flex>}
                {programa.estado === "APROBADO" && <Button mt={3} colorPalette="blue" loading={busy} disabled={!canEmit} onClick={() => void emit()}>Emitir OF ({active.length - emitted})</Button>}
                {programa.estado === "APROBADO" && !batchEnabled && <Text fontSize="sm" color="fg.muted" mt={2}>La emisión requiere habilitar el flujo de Batch Record.</Text>}
                {programa.estado === "CERRADO" && <Alert.Root status="info" mt={3}><Alert.Indicator /><Text>Cerrado indica que las OF fueron emitidas; su fabricación y calidad se siguen en cada orden.</Text></Alert.Root>}
                {!programa.id && <Text mt={3}>Primero debe guardarse la programación de esta semana.</Text>}
            </Box>
            {nominal ? <MpsFabricacionReadonlyReviewPanel programa={programa} onOpenOrders={setOrderItem} /> : <MpsFabricacionLegacyView programa={programa} />}
            <MpsFabricacionObservacionesPanel mode="aprobacion" mps={programa.id ? programa : null} observaciones={observaciones} isLoading={observacionesLoading} error={observacionesError || null} disabled={busy || conflict || level < 1} onRetry={() => setRefresh(value => value + 1)} onCreateObservacion={createObservation} onCerrarObservacion={closeObservation} />
        </>}
        <MpsFabricacionItemOrdersModal item={orderItem} onClose={() => setOrderItem(null)} />
    </VStack>;
}
