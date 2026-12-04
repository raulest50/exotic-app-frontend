export interface AreaOperativa {
    areaId: number;
    nombre: string;
    descripcion: string;
}

export interface ProcesoRutaOption {
    procesoId: number;
    nombre: string;
    poeVigenteDisponible: boolean;
    poeVigenteVersion: number | null;
}

export interface SemiterminadoRutaOption {
    productoId: string;
    nombre: string;
    unidadMedida: string;
    requiereOrdenFabricacion: boolean;
    inventareable: boolean;
}

export type SemiterminadoRutaRol = "PRODUCE" | "CONSUME";
export type SemiterminadoSearchMode = "CODE_EXACT" | "CODE_CONTAINS" | "NAME_CONTAINS";
export type SemiterminadoFabricacionFilter = "ALL" | "WITH_OF" | "INTEGRATED";
export interface SemiterminadoRutaPage {
    content: SemiterminadoRutaOption[];
    totalElements: number;
    totalPages: number;
    number: number;
}

export interface RutaProcesoNodeData {
    [key: string]: unknown;
    semiterminadoIds?: string[];
    semiterminadoProducidoIds?: string[];
    semiterminadosProducidos?: SemiterminadoRutaOption[];
    semiterminadosConsumidos?: SemiterminadoRutaOption[];
    label: string;
    areaOperativaId: number | null;
    areaOperativaNombre: string | null;
    procesoProduccionId: number | null;
    procesoProduccionNombre: string | null;
    poeVigenteDisponible: boolean;
    poeVigenteVersion: number | null;
    hasLeftHandle?: boolean;
    hasRightHandle?: boolean;
    duracionEstimadaMinutos?: number;
    requiereJornadaLaboral?: boolean;
}

export interface RutaProcesoNodeDTO {
    semiterminadoIds?: string[];
    semiterminadoProducidoIds?: string[];
    semiterminadosProducidos?: SemiterminadoRutaOption[];
    semiterminadosConsumidos?: SemiterminadoRutaOption[];
    id: string;
    posicionX: number;
    posicionY: number;
    areaOperativaId: number | null;
    areaOperativaNombre: string | null;
    procesoProduccionId: number | null;
    procesoProduccionNombre: string | null;
    poeVigenteDisponible: boolean;
    poeVigenteVersion: number | null;
    label: string;
    hasLeftHandle: boolean;
    hasRightHandle: boolean;
    duracionEstimadaMinutos: number;
    requiereJornadaLaboral: boolean;
}

export interface RutaProcesoEdgeDTO {
    id: string;
    sourceNodeId: string;
    targetNodeId: string;
}

export interface RutaProcesoNodePositionDTO {
    id: string;
    posicionX: number;
    posicionY: number;
}

export interface RutaProcesoLayoutUpdateDTO {
    layoutRevision: number;
    nodes: RutaProcesoNodePositionDTO[];
}

export interface RutaProcesoCatDTO {
    rolesSchemaVersion?: 1 | null;
    id?: number;
    categoriaId: number;
    versionId?: number | null;
    versionNumber?: number | null;
    estado?: string | null;
    vigenteDesde?: string | null;
    vigenteHasta?: string | null;
    creadoEn?: string | null;
    creadoPor?: string | null;
    motivoCambio?: string | null;
    layoutRevision?: number | null;
    layoutActualizadoEn?: string | null;
    layoutActualizadoPor?: string | null;
    nodes: RutaProcesoNodeDTO[];
    edges: RutaProcesoEdgeDTO[];
}
