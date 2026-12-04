export interface ProductoReporteProduccionEtapa {
    productoId: string;
    productoNombre: string;
    unidadMedida: string;
    manufacturingVersionId: number;
    nodosOrigen: string[];
    productoFinalOrden: boolean;
}

export interface ConfiguracionReporteProduccionEtapa {
    requerido: boolean;
    productos: ProductoReporteProduccionEtapa[];
}

export interface ReporteProduccionEtapaDato {
    productoId: string;
    productoNombre: string;
    unidadMedida: string;
    cantidad: string | number;
}

export interface HistorialReporteProduccionEtapa {
    eventoId: number;
    fechaEvento?: string | null;
    usuario?: string | null;
    vigente: boolean;
    reportesProduccion: ReporteProduccionEtapaDato[];
}

export function cantidadReporteProduccionValida(cantidad: string): boolean {
    return /^\d+(?:\.\d{1,4})?$/.test(cantidad) && Number.isFinite(Number(cantidad)) && Number(cantidad) > 0;
}

export interface AreaOperativaOrdenDetalleDTO {
    orden: OrdenOperativaResumenDTO;
    seguimiento: SeguimientoOperativoItemDTO[];
    rutaProceso: RutaProcesoVisualDTO;
    bom: BomJerarquicoDTO;
}

export interface OrdenFabricacionOperacionDTO {
    configuracionReporteProduccion?: ConfiguracionReporteProduccionEtapa | null;
    reportesProduccion?: ReporteProduccionEtapaDato[];
    historialReportesProduccion?: HistorialReporteProduccionEtapa[];
    id: number;
    ordenFabricacionId: number;
    frontendNodeId: string;
    procesoProduccionId?: number | null;
    procesoNombre: string;
    areaOperativaId: number;
    areaOperativaNombre: string;
    posicionSecuencia: number;
    estado: number;
    estadoDescripcion: string;
    fechaEstadoActual?: string | null;
    fechaVisible?: string | null;
    fechaCompletado?: string | null;
    usuarioReporta?: string | null;
    observaciones?: string | null;
    batchRecordEtapaId?: number | null;
    poeDocumentoVersionId?: number | null;
    poeVersion?: number | null;
    poeNombreArchivo?: string | null;
}

export interface OrdenFabricacionOperativaDTO {
    ordenFabricacionId: number;
    estado: string;
    semiTerminadoId: string;
    semiTerminadoNombre: string;
    manufacturingVersionId: number;
    manufacturingVersionNumber: number;
    cantidadPlanificada: number;
    unidadMedida: string;
    loteId: number;
    lote: string;
    loteProvisional?: boolean;
    estadoCalidadLote: string;
    batchRecordId: number;
    batchRecordCodigo: string;
    fechaCreacion: string;
    fechaLanzamiento?: string | null;
    fechaFinalPlanificada?: string | null;
    creadaPor: string;
    responsable?: string | null;
    observaciones?: string | null;
    ordenProduccionOrigenId?: number | null;
    liberadaEn?: string | null;
    politicaDispensacionInicio?: string | null;
    estadoDispensacionMateriales?: string | null;
    operaciones: OrdenFabricacionOperacionDTO[];
}

export interface OrdenOperativaResumenDTO {
    ordenId: number;
    loteAsignado: string | null;
    productoId: string;
    productoNombre: string;
    cantidadProducir: number;
    estadoOrden: number;
    politicaDispensacionInicio: string | null;
    fechaAplicacionPoliticaDispensacion: string | null;
    estadoDispensacionMateriales: string | null;
    ordenObservaciones: string | null;
    fechaCreacion: string | null;
    fechaInicio: string | null;
    fechaFinal: string | null;
    fechaFinalPlanificada: string | null;
    fechaInicioEstimacion: string | null;
    fechaFinalEstimada: string | null;
    duracionCalendarioRutaCriticaMinutos: number | null;
    categoriaId: number | null;
    categoriaNombre: string | null;
}

export interface SeguimientoOperativoItemDTO {
    configuracionReporteProduccion?: ConfiguracionReporteProduccionEtapa | null;
    reportesProduccion?: ReporteProduccionEtapaDato[];
    historialReportesProduccion?: HistorialReporteProduccionEtapa[];
    seguimientoId: number;
    nodeId: number;
    nodeLabel: string;
    areaId: number | null;
    areaNombre: string | null;
    estado: number;
    estadoDescripcion: string;
    fechaVisible: string | null;
    fechaEstadoActual: string | null;
    fechaCompletado: string | null;
    duracionEstimadaMinutos: number;
    requiereJornadaLaboral: boolean;
    usuarioReportaNombre: string | null;
    observaciones: string | null;
    procesoProduccionId: number | null;
    procesoProduccionNombre: string | null;
    puedeConsultarPoe: boolean;
    poe: PoeOperativoDTO | null;
}

export interface PoeOperativoDTO {
    documentoVersionId: number;
    version: number;
    nombreArchivo: string;
    contentType: string;
}

export interface EquipoLoteOfOption {
    id: string;
    nombre: string;
    codigoLoteFabricacion: string | null;
    tipoRecursoId: number;
    tipoRecursoNombre: string;
    lotePrevisto: string | null;
}

export interface EquiposLoteOfContexto {
    items: EquipoLoteOfOption[];
    requiereEquipoLoteOf: boolean;
    esOperacionSalida: boolean;
    fechaLote: string | null;
    loteProvisional: boolean;
    loteActual: string;
}

export interface ConsumoSemiterminadoRequerimientoDTO {
    productoId: string;
    productoNombre: string;
    unidadMedida: string;
    cantidadRequerida: string;
    cantidadRegistrada: string;
    cantidadPendiente: string;
}

export interface ConsumoSemiterminadoLoteDTO {
    loteId: number;
    batchNumber: string;
    fechaVencimiento: string | null;
    estadoCalidad: string | null;
    cantidadDisponible: string;
    ordenFabricacionOrigenId: number | null;
    batchRecordOrigenId: number | null;
    batchRecordOrigenCodigo: string | null;
}

export interface ConsumoSemiterminadoRegistroDTO {
    transaccionId: number;
    fecha: string;
    usuario: string;
    observaciones: string | null;
    items: Array<{ productoId: string; loteId: number; batchNumber: string; cantidad: string; ordenFabricacionOrigenId: number | null; batchRecordOrigenId: number | null; batchRecordOrigenCodigo: string | null }>;
}

export interface ConsumoSemiterminadosContextoDTO {
    ordenId: number;
    seguimientoId: number;
    rutaProcesoVersionId: number | null;
    rutaProcesoNodeId: number | null;
    areaOperativaId: number;
    areaOperativaNombre: string;
    legacy: boolean;
    puedeRegistrar: boolean;
    motivoBloqueo: string | null;
    requerimientos: ConsumoSemiterminadoRequerimientoDTO[];
    registros: ConsumoSemiterminadoRegistroDTO[];
}

export interface PoeViewerTarget {
    url: string;
    procesoNombre: string;
    areaNombre: string;
    version: number;
}

export interface RutaProcesoVisualDTO {
    nodes: RutaProcesoVisualNodeDTO[];
    edges: RutaProcesoVisualEdgeDTO[];
}

export interface RutaProcesoVisualNodeDTO {
    nodeId: number;
    frontendId: string;
    label: string | null;
    areaId: number | null;
    areaNombre: string | null;
    posicionX: number;
    posicionY: number;
    hasLeftHandle: boolean;
    hasRightHandle: boolean;
    seguimientoId: number | null;
    estadoActual: number | null;
    estadoDescripcion: string | null;
    fechaEstadoActual: string | null;
    duracionEstimadaMinutos: number;
    requiereJornadaLaboral: boolean;
    currentLeaderArea: boolean;
}

export interface RutaProcesoVisualEdgeDTO {
    edgeId: number;
    frontendId: string;
    sourceNodeId: number;
    targetNodeId: number;
    sourceFrontendId: string;
    targetFrontendId: string;
}

export interface BomJerarquicoDTO {
    receta: BomRecetaNodeDTO[];
    empaque: BomEmpaqueItemDTO[];
}

export interface BomRecetaNodeDTO {
    insumoId: number | null;
    productoId: string;
    productoNombre: string;
    cantidadTotalRequerida: number;
    tipoUnidades: string | null;
    tipoProducto: string;
    inventareable: boolean;
    subInsumos: BomRecetaNodeDTO[];
}

export interface BomEmpaqueItemDTO {
    productoId: string;
    productoNombre: string;
    cantidadTotalRequerida: number;
    tipoUnidades: string | null;
    inventareable: boolean;
}
