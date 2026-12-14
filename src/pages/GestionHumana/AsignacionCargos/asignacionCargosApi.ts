import axios from "axios";
import EndPointsURL from "../../../api/EndPointsURL";
import type {
    CatalogoCargos,
    EventoAsignacion,
    FiltrosAsignacion,
    GuardarAsignacionRequest,
    PaginaAsignacion,
    ResultadoAsignacion,
    TrabajadorAsignacion,
} from "./types";

const base = new EndPointsURL().personal_asignacion_cargos;

export const asignacionCargosApi = {
    cargos: async (signal?: AbortSignal): Promise<CatalogoCargos> =>
        (await axios.get<CatalogoCargos>(`${base}/cargos`, { signal })).data,
    trabajadores: async (filtros: FiltrosAsignacion, page: number, size: number, signal?: AbortSignal, empleadoId?: number): Promise<PaginaAsignacion<TrabajadorAsignacion>> =>
        (await axios.get<PaginaAsignacion<TrabajadorAsignacion>>(`${base}/trabajadores`, {
            signal,
            params: { ...filtros, q: filtros.q.trim() || undefined, cargoId: filtros.cargoId || undefined, empleadoId, page, size },
        })).data,
    guardar: async (body: GuardarAsignacionRequest): Promise<ResultadoAsignacion> =>
        (await axios.post<ResultadoAsignacion>(`${base}/lotes`, body)).data,
    historial: async (empleadoId: number, page: number, signal?: AbortSignal): Promise<PaginaAsignacion<EventoAsignacion>> =>
        (await axios.get<PaginaAsignacion<EventoAsignacion>>(`${base}/historial`, { params: { empleadoId, page, size: 10 }, signal })).data,
};

export async function recargarTrabajadoresSeleccionados(trabajadores: TrabajadorAsignacion[]): Promise<TrabajadorAsignacion[]> {
    const actualizados: TrabajadorAsignacion[] = [];
    for (let inicio = 0; inicio < trabajadores.length; inicio += 5) {
        const grupo = await Promise.all(trabajadores.slice(inicio, inicio + 5).map(async (trabajador) => {
            const pagina = await asignacionCargosApi.trabajadores({
                q: "", estado: "TODOS", asignacion: "TODOS", cargoId: "",
            }, 0, 1, undefined, trabajador.empleadoId);
            const actual = pagina.content.find((item) => item.empleadoId === trabajador.empleadoId);
            if (!actual) throw new Error(`No fue posible actualizar al integrante ${trabajador.empleadoId}. Vuelva a consultarlo en la lista antes de continuar.`);
            return actual;
        }));
        actualizados.push(...grupo);
    }
    return actualizados;
}

export function errorAsignacion(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data as { detail?: unknown; message?: unknown } | undefined;
        if (typeof data?.detail === "string") return data.detail;
        if (typeof data?.message === "string") return data.message;
        if (error.response?.status === 409) return "Las asignaciones o el organigrama cambiaron. Recargue la selección y revise los movimientos antes de confirmar nuevamente.";
    }
    return error instanceof Error ? error.message : "No fue posible completar la operación de asignación de cargos.";
}
