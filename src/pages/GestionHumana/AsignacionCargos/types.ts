import type { IdentificacionPersonal } from '../types';

export type EstadoAsignacion = "TODOS" | "SIN_CARGO" | "CON_CARGO";
export type EstadoTrabajador = "ACTIVO" | "INACTIVO";
export type OperacionAsignacion = "ASIGNAR" | "REASIGNAR" | "RETIRAR";

export interface TrabajadorAsignacion extends IdentificacionPersonal {
    empleadoId: number;
    nombres: string;
    apellidos: string;
    estado: EstadoTrabajador;
    departamento: string | null;
    cargoActualId: string | null;
    cargoActualTitulo: string | null;
    cargoAnteriorTexto: string | null;
    version: number;
}

export interface CargoAsignacion {
    idCargo: string;
    tituloCargo: string;
    departamento: string;
    politicaOcupacion: "UNA" | "VARIAS";
    ocupantes: number;
    responsable: string | null;
}

export interface CatalogoCargos {
    revision: number;
    cargos: CargoAsignacion[];
}

export interface PaginaAsignacion<T> {
    content: T[];
    number: number;
    totalPages: number;
    totalElements: number;
}

export interface FiltrosAsignacion {
    q: string;
    estado: EstadoTrabajador | "TODOS";
    cargoId: string;
    asignacion: EstadoAsignacion;
}

export interface GuardarAsignacionRequest {
    operacion: OperacionAsignacion;
    baseRevision: number;
    cargoDestinoId: string | null;
    motivo: string;
    trabajadores: Array<Pick<TrabajadorAsignacion, "empleadoId" | "version" | "cargoActualId">>;
}

export interface ResultadoAsignacion {
    revision: number;
    loteId: string;
    actualizados: TrabajadorAsignacion[];
}

export interface EventoAsignacion {
    id: number;
    empleadoId: number;
    nombreEmpleado: string;
    fecha: string;
    cargoAnteriorId: string | null;
    cargoAnteriorTitulo: string | null;
    cargoDestinoId: string | null;
    cargoDestinoTitulo: string | null;
    motivo: string;
    usuarioResponsable: string;
    loteId: string;
}

export function nombreTrabajador(trabajador: TrabajadorAsignacion): string {
    return `${trabajador.nombres} ${trabajador.apellidos}`.trim();
}
