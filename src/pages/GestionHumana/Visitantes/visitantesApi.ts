import axios from "axios";
import EndPointsURL from "../../../api/EndPointsURL";
import type { AvisoFirmaSalidaVisitante, AvisoVisitantes, FiltrosVisitantes, PaginaVisitantes, ReciboVisitante, RegistrarSalidaVisitanteRequest, RegistroVisitante, RegistroVisitanteRequest, VisitantesConfiguracion, VisitantesConfiguracionRequest } from "./types";

export async function obtenerConfiguracionVisitantes(signal: AbortSignal): Promise<VisitantesConfiguracion> {
    return (await axios.get<VisitantesConfiguracion>(`${EndPointsURL.getDomain()}/api/visitantes/configuracion`, {
        signal, timeout: 30_000,
    })).data;
}

export async function guardarConfiguracionVisitantes(body: VisitantesConfiguracionRequest, signal: AbortSignal): Promise<VisitantesConfiguracion> {
    return (await axios.put<VisitantesConfiguracion>(`${EndPointsURL.getDomain()}/api/visitantes/configuracion`, body, {
        signal, timeout: 30_000,
    })).data;
}

export async function obtenerAvisoVisitantes(signal: AbortSignal): Promise<AvisoVisitantes> {
    const response = await fetch(`${EndPointsURL.getDomain()}/api/public/visitantes/aviso`, {
        credentials: "omit", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    });
    if (!response.ok) throw new Error("No fue posible consultar el aviso de privacidad.");
    return response.json() as Promise<AvisoVisitantes>;
}

export async function obtenerAvisoFirmaSalidaVisitante(signal: AbortSignal): Promise<AvisoFirmaSalidaVisitante> {
    return (await axios.get<AvisoFirmaSalidaVisitante>(`${EndPointsURL.getDomain()}/gestion-humana/visitantes/aviso-salida`, {
        signal, timeout: 15_000,
    })).data;
}

export async function obtenerFirmaVisitante(id: number, signal: AbortSignal, tipo: "ingreso" | "salida" = "ingreso"): Promise<Blob> {
    const recurso = tipo === "salida" ? "firma-salida" : "firma";
    return (await axios.get<Blob>(`${EndPointsURL.getDomain()}/gestion-humana/visitantes/${id}/${recurso}`, {
        responseType: "blob", signal,
    })).data;
}

export async function registrarVisitante(body: RegistroVisitanteRequest): Promise<ReciboVisitante> {
    // Fetch deliberately avoids the authenticated Axios defaults and interceptors.
    const response = await fetch(`${EndPointsURL.getDomain()}/api/public/visitantes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
        if (response.status === 400) throw new Error("Revise los datos obligatorios y las autorizaciones. Si el aviso de privacidad cambió, actualice el aviso y vuelva a autorizar.");
        if (response.status === 413) throw new Error("La firma supera el tamaño permitido. Límpiela y vuelva a dibujarla.");
        if (response.status === 503) throw new Error("El registro está temporalmente fuera de servicio. Diríjase a recepción.");
        if (response.status === 429) throw new Error("Se han recibido varios registros en poco tiempo. Espere un minuto e intente nuevamente.");
        throw new Error("No fue posible confirmar el registro. Intente nuevamente o comuníquese con recepción.");
    }
    return response.json() as Promise<ReciboVisitante>;
}

export async function consultarVisitantes(page: number, signal: AbortSignal, filtros: FiltrosVisitantes): Promise<PaginaVisitantes> {
    return (await axios.get<PaginaVisitantes>(`${EndPointsURL.getDomain()}/gestion-humana/visitantes`, {
        params: {
            page, size: filtros.size, fecha: filtros.fecha,
            horaDesde: filtros.horaDesde || undefined,
            horaHasta: filtros.horaHasta || undefined,
            nombre: filtros.nombre.trim() || undefined,
        },
        signal,
    })).data;
}

export async function registrarSalidaVisitante(id: number, body: RegistrarSalidaVisitanteRequest): Promise<RegistroVisitante> {
    return (await axios.patch<RegistroVisitante>(`${EndPointsURL.getDomain()}/gestion-humana/visitantes/${id}/salida`, body, { timeout: 30_000 })).data;
}
