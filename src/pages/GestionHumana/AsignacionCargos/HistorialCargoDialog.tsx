import { useEffect, useState } from "react";
import axios from "axios";
import { documentoPersonal } from '../../../features/identificacion/types';
import { Box, Button, CloseButton, Dialog, Flex, Portal, Spinner, Stack, Text } from "@chakra-ui/react";
import { asignacionCargosApi, errorAsignacion } from "./asignacionCargosApi";
import { nombreTrabajador, type EventoAsignacion, type PaginaAsignacion, type TrabajadorAsignacion } from "./types";

interface Props { trabajador: TrabajadorAsignacion; onClose: () => void }

const fechaHora = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });

export default function HistorialCargoDialog({ trabajador, onClose }: Props) {
    const [pagina, setPagina] = useState<PaginaAsignacion<EventoAsignacion> | null>(null);
    const [page, setPage] = useState(0);
    const [revision, setRevision] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    useEffect(() => {
        const controller = new AbortController();
        setLoading(true); setError("");
        asignacionCargosApi.historial(trabajador.empleadoId, page, controller.signal)
            .then((data) => { if (!controller.signal.aborted) setPagina(data); })
            .catch((cause: unknown) => { if (!axios.isCancel(cause)) setError(errorAsignacion(cause)); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [trabajador.empleadoId, page, revision]);

    return <Dialog.Root open size="xl" scrollBehavior="inside" onOpenChange={({ open }) => { if (!open) onClose(); }}>
        <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content>
            <Dialog.Header><Dialog.Title>Historial de cargos</Dialog.Title><Text color="fg.muted" mt={1}>{nombreTrabajador(trabajador)} · {documentoPersonal(trabajador)}</Text></Dialog.Header>
            <Dialog.Body><Stack gap={4}>
                {loading && <Text role="status"><Spinner size="sm" mr={2} />Consultando historial…</Text>}
                {error && <Box role="alert"><Text color="fg.error">{error}</Text><Button mt={2} variant="outline" size="sm" onClick={() => setRevision((value) => value + 1)}>Reintentar</Button></Box>}
                {!loading && !error && pagina?.content.length === 0 && <Text>Este integrante aún no tiene historial de cargos.</Text>}
                {!loading && !error && pagina?.content.map((evento) => <Box key={evento.id} borderWidth="1px" rounded="md" p={4}>
                    <Text fontWeight="medium">{evento.cargoAnteriorTitulo || "Sin cargo asignado"} → {evento.cargoDestinoTitulo || "Sin cargo asignado"}</Text>
                    <Text fontSize="sm" color="fg.muted" mt={1}>{fechaHora.format(new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(evento.fecha) ? evento.fecha : `${evento.fecha}-05:00`))} · {evento.usuarioResponsable}</Text>
                    <Text mt={2} whiteSpace="pre-wrap" overflowWrap="anywhere">{evento.motivo}</Text>
                    <Text mt={2} fontSize="xs" color="fg.muted" overflowWrap="anywhere">Lote: {evento.loteId}</Text>
                </Box>)}
                {pagina && pagina.totalPages > 1 && <Flex justify="center" align="center" gap={3} flexWrap="wrap"><Button size="sm" variant="outline" disabled={loading || page === 0} onClick={() => setPage((value) => value - 1)}>Anterior</Button><Text fontSize="sm">Página {pagina.number + 1} de {pagina.totalPages}</Text><Button size="sm" variant="outline" disabled={loading || page >= pagina.totalPages - 1} onClick={() => setPage((value) => value + 1)}>Siguiente</Button></Flex>}
            </Stack></Dialog.Body>
            <Dialog.Footer><Button variant="outline" onClick={onClose}>Cerrar</Button></Dialog.Footer>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Cerrar historial de cargos" size="sm" /></Dialog.CloseTrigger>
        </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>;
}
