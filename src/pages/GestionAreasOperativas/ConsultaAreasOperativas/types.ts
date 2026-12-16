import type { AlcanceEjecucion, AlcanceMps, VisibilidadMps } from "../../../api/mpsAreaConfig";
import type { DocumentoIdentidad } from '../../../features/identificacion/types';

export interface CategoriaHabilitada {
    categoriaId: number;
    categoriaNombre: string;
    unidadMedidaId?: number | null;
    factorLote?: number | null;
}

export interface CategoriaHabilitadaMutation {
    categoriaId: number;
    unidadMedidaId?: number | null;
    factorLote?: number | null;
}

export interface AreaOperativa {
    areaId: number;
    nombre: string;
    descripcion: string;
    visibilidadMps?: VisibilidadMps;
    alcanceMps?: AlcanceMps;
    alcanceEjecucion?: AlcanceEjecucion;
    requiereEquipoLoteOf?: boolean;
    requiereReporteProduccionEtapa?: boolean;
    responsableArea: DocumentoIdentidad & {
        id: number;
        username: string;
        nombreCompleto: string;
    } | null;
    categoriasHabilitadas: CategoriaHabilitada[];
}

export const ALMACEN_GENERAL_AREA_ID = -1;

/** Resumen de catalogo; el ID se serializa como texto tanto para productos como recursos. */
export interface AreaOperativaAsociacionItem {
    id: string;
    nombre: string;
    detalle: string | null;
}

export function isAlmacenGeneralArea(area: Pick<AreaOperativa, 'areaId'> | null | undefined): boolean {
    return area?.areaId === ALMACEN_GENERAL_AREA_ID;
}

export type SearchType = 'NOMBRE' | 'RESPONSABLE' | 'ID';

export interface SearchAreaOperativaDTO {
    searchType: SearchType;
    nombre?: string;
    responsableId?: number;
    areaId?: number;
}

export interface AreaOperativaMutationDTO {
    nombre: string;
    descripcion: string;
    responsableId: number;
    visibilidadMps?: VisibilidadMps;
    alcanceMps?: AlcanceMps;
    alcanceEjecucion?: AlcanceEjecucion;
    requiereEquipoLoteOf?: boolean;
    requiereReporteProduccionEtapa?: boolean;
    categoriaIds?: number[];
    categoriasHabilitadas?: CategoriaHabilitadaMutation[];
}

export type UnidadRelacionAreaOperativa = 'ML' | 'L' | 'G' | 'KG' | 'U';

export interface UnidadMedidaAreaOperativa {
    id: number;
    areaId: number;
    nombre: string;
    relacionEstandar: number;
    unidadRelacion: UnidadRelacionAreaOperativa;
}

export interface UnidadMedidaAreaOperativaRequest {
    nombre: string;
    relacionEstandar: number;
    unidadRelacion: UnidadRelacionAreaOperativa;
}

export interface ConversionUnidadAreaOperativaResponse {
    unidadOrigen: UnidadMedidaAreaOperativa;
    unidadDestino: UnidadMedidaAreaOperativa;
    cantidadOrigen: number;
    cantidadBase: number;
    unidadBase: string;
    cantidadDestino: number;
}

export interface PaginatedResponse<T> {
    content: T[];
    totalPages: number;
    totalElements: number;
    number: number;
    size: number;
}
