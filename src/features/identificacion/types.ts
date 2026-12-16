import axios from 'axios';

export const TIPOS_IDENTIFICACION = {
    CC: 'Cédula de ciudadanía (CC)',
    CE: 'Cédula de extranjería (CE)',
    PASAPORTE: 'Pasaporte',
    PPT: 'Permiso por Protección Temporal (PPT)',
} as const;
export type TipoIdentificacion = keyof typeof TIPOS_IDENTIFICACION;
export interface IdentificacionPersonal {
    tipoIdentificacion: TipoIdentificacion;
    numeroIdentificacion: string;
}
export interface DocumentoIdentidad {
    tipoIdentificacion: TipoIdentificacion | null;
    numeroIdentificacion: string | null;
}
export interface PropagacionIdentificacion {
    usuarioId: number;
    integranteId: number;
    usuarioNombre: string;
    integranteNombre: string;
    documentoUsuario: DocumentoIdentidad;
    documentoIntegrante: DocumentoIdentidad;
    documentoNuevo: DocumentoIdentidad;
}

export function documentoPersonal(persona?: Partial<DocumentoIdentidad> | null): string {
    if (!persona?.tipoIdentificacion || !persona.numeroIdentificacion) return 'Sin documento registrado';
    const tipo = persona.tipoIdentificacion === 'PASAPORTE' ? 'Pasaporte' : persona.tipoIdentificacion;
    return `${tipo}: ${persona.numeroIdentificacion}`;
}

export function validarIdentificacion(tipo: TipoIdentificacion, numero: string): string | null {
    if (!Object.prototype.hasOwnProperty.call(TIPOS_IDENTIFICACION, tipo)) return 'Seleccione un tipo de identificación.';
    const normalizado = numero.trim().toUpperCase();
    if (tipo === 'PASAPORTE') {
        return /^[A-Z0-9]{1,30}$/.test(normalizado) ? null : 'El pasaporte debe contener entre 1 y 30 letras o dígitos, sin espacios ni signos.';
    }
    return /^[0-9]{1,30}$/.test(normalizado) ? null : 'El documento debe contener entre 1 y 30 dígitos, sin espacios ni signos.';
}

function esDocumento(value: unknown): value is DocumentoIdentidad {
    if (!value || typeof value !== 'object') return false;
    const doc = value as Record<string, unknown>;
    const tipoValido = doc.tipoIdentificacion === null || (typeof doc.tipoIdentificacion === 'string'
        && Object.prototype.hasOwnProperty.call(TIPOS_IDENTIFICACION, doc.tipoIdentificacion));
    return tipoValido && (doc.numeroIdentificacion === null || typeof doc.numeroIdentificacion === 'string');
}

export function propagacionRequerida(error: unknown): PropagacionIdentificacion | null {
    if (!axios.isAxiosError(error) || error.response?.status !== 409) return null;
    const data = error.response.data as Record<string, unknown> | undefined;
    if (data?.code !== 'IDENTIFICACION_PROPAGACION_REQUERIDA' || !data.propagacion || typeof data.propagacion !== 'object') return null;
    const value = data.propagacion as Record<string, unknown>;
    return typeof value.usuarioId === 'number' && typeof value.integranteId === 'number'
        && typeof value.usuarioNombre === 'string' && typeof value.integranteNombre === 'string'
        && esDocumento(value.documentoUsuario) && esDocumento(value.documentoIntegrante) && esDocumento(value.documentoNuevo)
        ? value as unknown as PropagacionIdentificacion : null;
}

export function errorIdentificacion(error: unknown, fallback: string): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data as unknown;
        if (typeof data === 'string' && data.trim()) return data;
        if (data && typeof data === 'object') {
            const body = data as Record<string, unknown>;
            if (body.code === 'IDENTIFICACION_PROPAGACION_DESACTUALIZADA') {
                return 'El vínculo o los documentos cambiaron. Revise los datos y vuelva a guardar para obtener una nueva confirmación.';
            }
            if (typeof body.detail === 'string' && body.detail) return body.detail;
            if (typeof body.message === 'string' && body.message) return body.message;
        }
    }
    return fallback;
}
