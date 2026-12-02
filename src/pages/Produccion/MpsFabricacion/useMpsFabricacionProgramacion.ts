import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useAppToast } from "@/components/ui/use-app-toast";
import { getExactTabNivel, MASTER_EFFECTIVE_NIVEL } from "../../../auth/accessHelpers";
import { useAccessSnapshot } from "../../../auth/usePermissions";
import { useMasterDirectives } from "../../../context/MasterDirectivesContext";
import { MASTER_DIRECTIVE_KEYS, MPS_FABRICACION_DIAS_BLOQUEO_EDICION_DEFAULT, MPS_FABRICACION_PERMITIR_AGREGAR_SEMITERMINADOS_APROBADO_DEFAULT } from "../../../context/masterDirectiveConstants";
import { Modulo } from "../../Usuarios/GestionUsuarios/types";
import { atenderObservacionMpsOf, consultarMpsOf, consultarObservacionesMpsOf, guardarProgramacionMpsOf, type MpsOfItem, type MpsOfItemRequest, type MpsOfObservacion, type MpsOfPrograma, type MpsOfRefreshSignal, type MpsOfSemiterminado } from "./mpsFabricacionApi";
import { addLocalDays, apiError, getCurrentIsoWeekMonday, multiplyNominal, todayBogota } from "./mpsFabricacion.utils";

export type MpsOfDraftItem = Omit<MpsOfItem, "id"> & { id: number | null; key: string };
const fromSaved = (item: MpsOfItem): MpsOfDraftItem => ({ ...item, key: `item-${item.id}` });
const requestItem = (item: MpsOfDraftItem): MpsOfItemRequest => ({ id: item.id, semiTerminadoId: item.semiTerminadoId,
    fechaEntrega: item.fechaEntrega, numeroLotes: item.numeroLotes, observaciones: item.observaciones?.trim() || null,
    loteSizeEsperado: item.loteSizeAplicado, tiempoDiasFabricacionEsperado: item.tiempoDiasFabricacionAplicado, unidadMedidaEsperada: item.unidadMedida });
const fingerprint = (items: MpsOfDraftItem[]) => JSON.stringify(items.map(requestItem));

export function useMpsFabricacionProgramacion({ operativo = false, refreshSignal, onMpsChanged }: {
    operativo?: boolean; refreshSignal?: MpsOfRefreshSignal | null; onMpsChanged?: (week: string) => void;
}) {
    const toast = useAppToast();
    const access = useAccessSnapshot();
    const directives = useMasterDirectives();
    const level = access.isMasterLike ? MASTER_EFFECTIVE_NIVEL : getExactTabNivel(access.moduloAccesos, Modulo.PRODUCCION, "PROGRAMACION_MPS_OF") ?? 0;
    const lockedDays = directives.getNumberDirective(MASTER_DIRECTIVE_KEYS.MPS_FABRICACION_DIAS_BLOQUEO_EDICION, MPS_FABRICACION_DIAS_BLOQUEO_EDICION_DEFAULT, { min: 0, max: 7 });
    const allowNew = directives.getBooleanDirective(MASTER_DIRECTIVE_KEYS.MPS_FABRICACION_PERMITIR_AGREGAR_SEMITERMINADOS_APROBADO, MPS_FABRICACION_PERMITIR_AGREGAR_SEMITERMINADOS_APROBADO_DEFAULT);
    const editableFrom = addLocalDays(todayBogota(), lockedDays);
    const [week, setWeek] = useState(getCurrentIsoWeekMonday);
    const [revision, setRevision] = useState(0);
    const [programa, setPrograma] = useState<MpsOfPrograma | null>(null);
    const [items, setItems] = useState<MpsOfDraftItem[]>([]);
    const [baseline, setBaseline] = useState("[]");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [conflict, setConflict] = useState(false);
    const [observaciones, setObservaciones] = useState<MpsOfObservacion[]>([]);
    const [observacionesLoading, setObservacionesLoading] = useState(false);
    const [observacionesError, setObservacionesError] = useState("");
    const receivedRefresh = useRef(0);
    const dirty = fingerprint(items) !== baseline;
    const approved = programa?.estado === "APROBADO" || programa?.estado === "CERRADO";
    const nominal = programa?.modeloProgramacion === "LOTES_ENTREGA";
    const canEdit = !operativo && level >= 1 && !directives.loading && !loading && !error && !saving && !conflict && nominal;
    const apply = useCallback((next: MpsOfPrograma) => {
        const fresh = (next.items ?? []).filter(item => item.estado === "ACTIVO").map(fromSaved);
        setPrograma(next); setItems(fresh); setBaseline(fingerprint(fresh)); setConflict(false);
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        setLoading(true); setError(""); setPrograma(null); setItems([]); setBaseline("[]"); setConflict(false);
        consultarMpsOf(week, operativo, controller.signal).then(next => { if (!controller.signal.aborted) apply(next); })
            .catch(err => { if (!controller.signal.aborted) setError(apiError(err)); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        setObservaciones([]); setObservacionesError("");
        if (!operativo) {
            setObservacionesLoading(true);
            consultarObservacionesMpsOf(week, controller.signal).then(next => { if (!controller.signal.aborted) setObservaciones(next); })
                .catch(err => { if (!controller.signal.aborted) setObservacionesError(apiError(err)); })
                .finally(() => { if (!controller.signal.aborted) setObservacionesLoading(false); });
        }
        return () => controller.abort();
    }, [week, revision, operativo, apply]);
    useEffect(() => {
        if (!dirty) return;
        const handler = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", handler);
        return () => window.removeEventListener("beforeunload", handler);
    }, [dirty]);
    useEffect(() => {
        if (!refreshSignal || refreshSignal.origin === "programacion" || refreshSignal.weekStartDate !== week || refreshSignal.sequence <= receivedRefresh.current) return;
        receivedRefresh.current = refreshSignal.sequence;
        if (dirty) setConflict(true); else setRevision(value => value + 1);
    }, [refreshSignal, week, dirty]);
    const changeWeek = (next: string) => {
        if (saving || next === week || (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos y cambiar de semana?"))) return;
        setWeek(next);
    };
    const refresh = () => {
        if (saving || (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos y actualizar?"))) return;
        setRevision(value => value + 1);
    };
    const canAddOnDate = (date: string) => canEdit && (approved || date >= editableFrom) && date >= week && date <= addLocalDays(week, 5);
    const add = (selected: MpsOfSemiterminado[], date: string): boolean => {
        if (!canAddOnDate(date)) return false;
        const fresh: MpsOfDraftItem[] = [];
        for (const semi of selected) {
            if (!semi.seleccionable || semi.loteSize == null || semi.tiempoDiasFabricacion == null) return false;
            if (approved && !allowNew && !programa?.items.some(item => item.semiTerminadoId === semi.productoId)) {
                toast({ title: "Referencia nueva no permitida", description: "La directiva OF no permite agregar semiterminados nuevos al programa aprobado.", status: "warning" }); return false;
            }
            if (items.some(item => item.semiTerminadoId === semi.productoId && item.fechaEntrega === date)) continue;
            fresh.push({ key: crypto.randomUUID(), id: null, semiTerminadoId: semi.productoId, semiTerminadoNombre: semi.nombre,
                unidadMedida: semi.unidadMedida, loteSizeAplicado: semi.loteSize, tiempoDiasFabricacionAplicado: semi.tiempoDiasFabricacion,
                numeroLotes: 1, cantidadTotal: semi.loteSize, fechaEntrega: date, fechaInicio: `${addLocalDays(date, -semi.tiempoDiasFabricacion)}T00:00:00`,
                fechaFinal: `${date}T00:00:00`, observaciones: null, estado: "ACTIVO", editable: true, cancelable: true,
                puedeMover: true, puedeEditarObservaciones: true, minimoLotes: 1, motivoBloqueo: null, lotes: [] });
        }
        setItems(old => [...old, ...fresh]); return true;
    };
    const update = (key: string, changes: Partial<Pick<MpsOfDraftItem, "numeroLotes" | "observaciones" | "fechaEntrega">>) => {
        if (!canEdit) return;
        const item = items.find(candidate => candidate.key === key);
        if (!item || (!approved && item.fechaEntrega < editableFrom)) return;
        if (changes.fechaEntrega) {
            if (!item.puedeMover || !canAddOnDate(changes.fechaEntrega)) return;
            if (items.some(candidate => candidate.key !== key && candidate.semiTerminadoId === item.semiTerminadoId && candidate.fechaEntrega === changes.fechaEntrega)) {
                toast({ title: "El semiterminado ya está agregado en ese día", status: "warning" }); return;
            }
        }
        if (changes.observaciones !== undefined && !item.puedeEditarObservaciones) return;
        setItems(old => old.map(current => {
            if (current.key !== key) return current;
            const next = { ...current, ...changes };
            try { next.cantidadTotal = multiplyNominal(next.loteSizeAplicado, next.numeroLotes); } catch { /* La validación conserva la captura inválida. */ }
            next.fechaInicio = `${addLocalDays(next.fechaEntrega, -next.tiempoDiasFabricacionAplicado)}T00:00:00`;
            next.fechaFinal = `${next.fechaEntrega}T00:00:00`;
            return next;
        }));
    };
    const remove = (key: string) => {
        const item = items.find(candidate => candidate.key === key);
        if (!canEdit || !item || !item.cancelable || (!approved && item.fechaEntrega < editableFrom)) return;
        if (approved && item.id != null && !window.confirm(`¿Cancelar todos los lotes de ${item.semiTerminadoNombre}? Sus OF e historia se conservarán.`)) return;
        setItems(old => old.filter(candidate => candidate.key !== key));
    };
    const issues = items.flatMap(item => {
        const result: string[] = [];
        if (!Number.isInteger(item.numeroLotes) || item.numeroLotes < Math.max(1, item.minimoLotes)) result.push(`${item.semiTerminadoNombre}: indique un número entero de lotes, mínimo ${Math.max(1, item.minimoLotes)}.`);
        if (!/^\d{4}-\d{2}-\d{2}T/.test(item.fechaInicio)) result.push(`${item.semiTerminadoNombre}: el plazo produce una fecha fuera del calendario admitido.`);
        try { multiplyNominal(item.loteSizeAplicado, item.numeroLotes); } catch (err) { result.push(`${item.semiTerminadoNombre}: ${apiError(err)}`); }
        if (item.observaciones && item.observaciones.length > 2000) result.push(`${item.semiTerminadoNombre}: la observación admite 2000 caracteres.`);
        return result;
    });
    if (items.reduce((total, item) => total + item.numeroLotes, 0) > 1000) issues.push("El programa admite como máximo 1000 lotes activos.");
    const save = async () => {
        if (!canEdit || !dirty || issues.length || !programa) return;
        setSaving(true);
        try {
            const next = await guardarProgramacionMpsOf(week, { version: programa.version, items: items.map(requestItem) }, approved);
            apply(next); onMpsChanged?.(week);
            toast({ title: approved ? "Cambios MPS OF guardados" : "Borrador MPS OF guardado", status: "success" });
        } catch (err) {
            if (axios.isAxiosError(err) && err.response?.status === 409) setConflict(true);
            toast({ title: "No fue posible guardar el MPS OF", description: apiError(err), status: "error" });
        } finally { setSaving(false); }
    };
    const attend = async (id: number, response: string) => {
        if (!canEdit || dirty || !programa) throw new Error("Guarde y actualice la programación antes de atender observaciones.");
        setSaving(true);
        try { await atenderObservacionMpsOf(id, programa.version, response); setRevision(value => value + 1); onMpsChanged?.(week); }
        catch (err) { if (axios.isAxiosError(err) && err.response?.status === 409) setConflict(true); toast({ title: "No se pudo atender la observación", description: apiError(err), status: "error" }); throw err; }
        finally { setSaving(false); }
    };
    return { week, programa, items, loading, error, saving, conflict, dirty, approved, canEdit, editableFrom, issues,
        observaciones, observacionesLoading, observacionesError, canAddOnDate, changeWeek, refresh, add, update, remove, save, attend };
}
