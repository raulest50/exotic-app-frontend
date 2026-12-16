import { useId, useRef, useState } from "react";
import axios from "axios";
import { documentoPersonal } from '../../../features/identificacion/types';
import { Alert, Badge, Box, Button, Checkbox, CloseButton, Dialog, Field, Flex, IconButton, Portal, Stack, Table, Text, Textarea } from "@chakra-ui/react";
import { LuSearch, LuX } from "react-icons/lu";
import { Tooltip } from "@/components/ui/tooltip";
import CargoPickerDialog from "./CargoPickerDialog";
import { asignacionCargosApi, errorAsignacion, recargarTrabajadoresSeleccionados } from "./asignacionCargosApi";
import { nombreTrabajador, type CatalogoCargos, type GuardarAsignacionRequest, type ResultadoAsignacion, type TrabajadorAsignacion } from "./types";

interface Props {
    iniciales: TrabajadorAsignacion[];
    catalogoInicial: CatalogoCargos;
    retirar: boolean;
    onClose: () => void;
    onActualizarSeleccion: (trabajadores: TrabajadorAsignacion[], catalogo: CatalogoCargos) => void;
    onSaved: (resultado: ResultadoAsignacion, revisados: number[]) => void;
}

export default function AsignarCargoDialog({ iniciales, catalogoInicial, retirar, onClose, onActualizarSeleccion, onSaved }: Props) {
    const id = useId();
    const motivoRef = useRef<HTMLTextAreaElement>(null);
    const destinoRef = useRef<HTMLButtonElement>(null);
    const confirmacionRef = useRef<HTMLInputElement>(null);
    const enviando = useRef(false);
    const [trabajadores, setTrabajadores] = useState(iniciales);
    const [catalogo, setCatalogo] = useState(catalogoInicial);
    const [destinoId, setDestinoId] = useState("");
    const [buscandoCargo, setBuscandoCargo] = useState(false);
    const [motivo, setMotivo] = useState("");
    const [preparado, setPreparado] = useState<GuardarAsignacionRequest | null>(null);
    const [confirmado, setConfirmado] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [conflicto, setConflicto] = useState(false);
    const [mensaje, setMensaje] = useState("");
    const destino = catalogo.cargos.find((cargo) => cargo.idCargo === destinoId);
    const cambios = trabajadores.filter((trabajador) => retirar ? Boolean(trabajador.cargoActualId) : trabajador.cargoActualId !== destinoId);
    const nuevos = retirar ? 0 : cambios.filter((trabajador) => !trabajador.cargoActualId).length;
    const reubicados = retirar ? 0 : cambios.length - nuevos;
    const sinCambios = trabajadores.length - cambios.length;
    const ocupacionFinal = (destino?.ocupantes ?? 0) + cambios.length;
    const inactivos = retirar || !destino ? [] : cambios.filter((trabajador) => trabajador.estado !== "ACTIVO");
    const conflictoOcupacion = !retirar && destino?.politicaOcupacion === "UNA" && ocupacionFinal > 1
        ? `Este cargo admite una persona. Tiene ${destino.ocupantes} ocupante${destino.ocupantes === 1 ? "" : "s"} y el lote dejaría ${ocupacionFinal}. Elija otro destino o resuelva la ocupación mediante un retiro explícito; nadie se retirará automáticamente.`
        : "";
    const puedeRevisar = (retirar || Boolean(destino)) && cambios.length > 0 && motivo.trim().length > 0 && !conflictoOcupacion && inactivos.length === 0;

    const revisar = () => {
        if (!puedeRevisar || busy) return;
        setError(""); setMensaje(""); setConfirmado(false);
        setPreparado({
            operacion: retirar ? "RETIRAR" : reubicados > 0 ? "REASIGNAR" : "ASIGNAR",
            baseRevision: catalogo.revision,
            cargoDestinoId: retirar ? null : destinoId,
            motivo: motivo.trim(),
            trabajadores: cambios.map(({ empleadoId, version, cargoActualId }) => ({ empleadoId, version, cargoActualId })),
        });
        window.requestAnimationFrame(() => confirmacionRef.current?.focus());
    };

    const guardar = async () => {
        if (!preparado || !confirmado || enviando.current || conflicto) return;
        enviando.current = true; setBusy(true); setError("");
        try {
            const resultado = await asignacionCargosApi.guardar(preparado);
            onSaved(resultado, trabajadores.map((trabajador) => trabajador.empleadoId));
        } catch (cause) {
            setError(errorAsignacion(cause));
            setConflicto(axios.isAxiosError(cause) && cause.response?.status === 409);
            setConfirmado(false);
        } finally { enviando.current = false; setBusy(false); }
    };

    const recargar = async () => {
        if (enviando.current) return;
        enviando.current = true; setBusy(true); setError("");
        try {
            const [actuales, nuevoCatalogo] = await Promise.all([
                recargarTrabajadoresSeleccionados(trabajadores), asignacionCargosApi.cargos(),
            ]);
            const diferentes = actuales.filter((actual, index) => actual.cargoActualId !== trabajadores[index].cargoActualId || actual.version !== trabajadores[index].version).length;
            setTrabajadores(actuales); setCatalogo(nuevoCatalogo); setPreparado(null); setConfirmado(false); setConflicto(false);
            onActualizarSeleccion(actuales, nuevoCatalogo);
            setMensaje(diferentes > 0 ? `Se actualizaron ${diferentes} integrantes de la selección. Revise nuevamente sus cargos de origen y el destino antes de confirmar.` : "Selección y ocupación actualizadas. Revise nuevamente los movimientos antes de confirmar.");
        } catch (cause) { setError(errorAsignacion(cause)); }
        finally { enviando.current = false; setBusy(false); }
    };

    return <Dialog.Root open size="xl" scrollBehavior="inside" closeOnInteractOutside={!busy && !buscandoCargo} closeOnEscape={!busy && !buscandoCargo} initialFocusEl={() => retirar ? motivoRef.current : destinoRef.current} onOpenChange={({ open }) => { if (!open && !enviando.current) onClose(); }}>
        <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content maxW="4xl">
            <Dialog.Header><Dialog.Title>{preparado ? "Revisar y confirmar" : retirar ? "Retirar asignaciones vigentes" : "Asignar o cambiar cargo"}</Dialog.Title><Text mt={1} color="fg.muted" fontSize="sm">{trabajadores.length} {trabajadores.length === 1 ? "integrante" : "integrantes"} · Como máximo un cargo vigente por persona</Text></Dialog.Header>
            <Dialog.Body><Stack gap={5}>
                <Flex gap={3} flexWrap="wrap" fontSize="sm" aria-label="Paso actual"><Text fontWeight={!preparado ? "semibold" : "normal"} color={!preparado ? "fg" : "fg.muted"}>1. Preparar cambios</Text><Text aria-hidden="true">→</Text><Text fontWeight={preparado ? "semibold" : "normal"} color={preparado ? "fg" : "fg.muted"}>2. Revisar y confirmar</Text></Flex>
                {retirar ? <Alert.Root status="warning"><Alert.Indicator /><Alert.Content><Alert.Title>Retiro de cargo</Alert.Title><Alert.Description>Los integrantes indicados quedarán sin cargo asignado. Esta acción se registrará con su motivo e historial.</Alert.Description></Alert.Content></Alert.Root>
                    : preparado ? <Box><Text fontSize="sm" color="fg.muted">Cargo destino</Text><Text fontWeight="semibold" fontSize="lg">{destino?.tituloCargo}</Text><Text fontSize="sm" color="fg.muted">{destino?.departamento}</Text></Box>
                        : <Field.Root required><Field.Label htmlFor={`${id}-destino`}>Cargo destino</Field.Label>
                            <Flex w="full" gap={2} align="center">
                                <Box flex="1" minW={0} borderWidth="1px" rounded="md" px={3} py={2} role="status" overflowWrap="anywhere">
                                    {destino ? <><Text fontWeight="medium">{destino.tituloCargo}</Text><Text fontSize="sm" color="fg.muted">{destino.departamento}</Text></> : <Text color="fg.muted">Seleccione un cargo del organigrama</Text>}
                                </Box>
                                <Tooltip content={destino ? "Cambiar cargo destino" : "Buscar cargo destino"}><IconButton ref={destinoRef} id={`${id}-destino`} type="button" aria-label={destino ? "Cambiar cargo destino" : "Buscar cargo destino"} aria-haspopup="dialog" variant="outline" colorPalette="blue" disabled={busy} onClick={() => setBuscandoCargo(true)}><LuSearch /></IconButton></Tooltip>
                                {destino && <Tooltip content="Quitar cargo seleccionado"><IconButton type="button" aria-label="Quitar cargo seleccionado" variant="ghost" disabled={busy} onClick={() => { setDestinoId(""); setError(""); setConfirmado(false); destinoRef.current?.focus(); }}><LuX /></IconButton></Tooltip>}
                            </Flex>
                            {destino && <Field.HelperText>Ocupación: {destino.politicaOcupacion === "UNA" ? "una persona" : "varias personas"} · {destino.ocupantes} ocupantes actuales{destino.responsable ? ` · Responsable: ${destino.responsable}` : ""}</Field.HelperText>}
                        </Field.Root>}
                {buscandoCargo && <CargoPickerDialog cargos={catalogo.cargos} seleccionadoId={destinoId} finalFocusEl={() => destinoRef.current} onClose={() => setBuscandoCargo(false)} onSelect={(cargo) => { setDestinoId(cargo.idCargo); setError(""); setConfirmado(false); setBuscandoCargo(false); }} />}
                <Box overflowX="auto"><Table.Root size="sm"><Table.Header><Table.Row><Table.ColumnHeader>Integrante</Table.ColumnHeader><Table.ColumnHeader>Cargo actual</Table.ColumnHeader><Table.ColumnHeader>Cargo destino</Table.ColumnHeader></Table.Row></Table.Header><Table.Body>
                    {trabajadores.map((trabajador) => {
                        const cambia = retirar ? Boolean(trabajador.cargoActualId) : Boolean(destino) && trabajador.cargoActualId !== destinoId;
                        return <Table.Row key={trabajador.empleadoId}><Table.Cell minW="180px"><Text fontWeight="medium">{nombreTrabajador(trabajador)}</Text><Text fontSize="xs" color="fg.muted">{documentoPersonal(trabajador)}</Text><Badge mt={1} variant="outline">{!cambia ? "Sin cambios" : retirar ? "Retiro" : trabajador.cargoActualId ? "Cambio de cargo" : "Asignación nueva"}</Badge></Table.Cell><Table.Cell minW="160px">{trabajador.cargoActualTitulo || "Sin cargo asignado"}{!trabajador.cargoActualId && trabajador.cargoAnteriorTexto && <Text fontSize="xs" color="fg.muted" mt={1}>Texto anterior: {trabajador.cargoAnteriorTexto} (sin vínculo)</Text>}</Table.Cell><Table.Cell minW="160px"><Text><span aria-hidden="true">→ </span>{retirar ? "Sin cargo asignado" : destino?.tituloCargo || "Por seleccionar"}</Text></Table.Cell></Table.Row>;
                    })}
                </Table.Body></Table.Root></Box>
                {(retirar || destino) && <Box bg="bg.subtle" borderWidth="1px" rounded="md" p={4}><Text>{retirar ? `${cambios.length} ${cambios.length === 1 ? "retiro" : "retiros"}` : `${nuevos} ${nuevos === 1 ? "asignación nueva" : "asignaciones nuevas"} · ${reubicados} ${reubicados === 1 ? "cambio" : "cambios"} de cargo`} · {sinCambios} sin cambios.</Text>{!retirar && destino && <Text mt={1} fontSize="sm">Ocupación del destino: {destino.ocupantes} → {ocupacionFinal}.</Text>}<Text fontSize="sm" color="fg.muted" mt={1}>Los integrantes sin cambios no generan movimientos ni historial.</Text></Box>}
                {conflictoOcupacion && <Text role="alert" color="fg.error">{conflictoOcupacion}</Text>}
                {inactivos.length > 0 && <Text role="alert" color="fg.error">Solo se pueden asignar integrantes activos. Revise la selección: {inactivos.map(nombreTrabajador).join(", ")}. Los integrantes inactivos sí pueden retirarse de su cargo vigente.</Text>}
                {preparado ? <Box><Text fontSize="sm" color="fg.muted">Motivo</Text><Text whiteSpace="pre-wrap" overflowWrap="anywhere">{preparado.motivo}</Text></Box> : <Field.Root required><Field.Label htmlFor={`${id}-motivo`}>Motivo de {retirar ? "retiro" : "la asignación o cambio"}</Field.Label><Textarea ref={motivoRef} id={`${id}-motivo`} maxLength={500} rows={3} value={motivo} disabled={busy} onChange={(event) => setMotivo(event.target.value)} /></Field.Root>}
                {mensaje && <Text role="status" color="fg.muted">{mensaje}</Text>}
                {error && <Text role="alert" color="fg.error">{error}</Text>}
                {conflicto && <Stack gap={2}><Text fontSize="sm">El lote conserva los movimientos revisados. Recargue expresamente para ver los cargos vigentes y preparar otra confirmación.</Text><Button alignSelf="start" variant="outline" disabled={busy} onClick={() => { void recargar(); }}>Recargar selección y revisar nuevamente</Button></Stack>}
                {preparado && <Checkbox.Root checked={confirmado} disabled={busy || conflicto} onCheckedChange={({ checked }) => setConfirmado(checked === true)}><Checkbox.HiddenInput ref={confirmacionRef} /><Checkbox.Control /><Checkbox.Label>{retirar ? "Confirmo los retiros indicados y que estas personas quedarán sin cargo asignado." : reubicados > 0 ? "Confirmo los cambios indicados; se finalizará cada asignación anterior." : "Confirmo las nuevas asignaciones indicadas."}</Checkbox.Label></Checkbox.Root>}
            </Stack></Dialog.Body>
            <Dialog.Footer justifyContent="space-between" gap={3} flexWrap="wrap"><Button variant="outline" disabled={busy} onClick={() => { if (preparado) { setPreparado(null); setConfirmado(false); } else onClose(); }}>{preparado ? "Volver y editar" : "Cancelar"}</Button><Button colorPalette={retirar ? "red" : "blue"} loading={busy} disabled={busy || conflicto || (preparado ? !confirmado : !puedeRevisar)} onClick={() => { if (preparado) void guardar(); else revisar(); }}>{preparado ? `Confirmar ${preparado.trabajadores.length} ${retirar ? preparado.trabajadores.length === 1 ? "retiro" : "retiros" : preparado.trabajadores.length === 1 ? "cambio" : "cambios"}` : "Revisar cambios"}</Button></Dialog.Footer>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Cerrar asignación de cargos" size="sm" disabled={busy} /></Dialog.CloseTrigger>
        </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>;
}
