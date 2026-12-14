import { useEffect, useRef, useState, type FormEvent } from "react";
import axios from "axios";
import { Box, Button, Checkbox, CloseButton, Dialog, Field, Heading, Input, Portal, SimpleGrid, Spinner, Stack, Text } from "@chakra-ui/react";
import type { AvisoFirmaSalidaVisitante, RegistroVisitante } from "./types";
import { obtenerAvisoFirmaSalidaVisitante, registrarSalidaVisitante } from "./visitantesApi";
import FirmaCanvas from "../Firma/FirmaCanvas";
import type { FirmaVisualSeleccionada } from "../Firma/firma.types";

const fechaHoraColombia = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});
const fechaLegible = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "medium",
});

function valoresIniciales() {
    const ahora = new Date();
    const partes = fechaHoraColombia.formatToParts(ahora);
    const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((parte) => parte.type === tipo)?.value;
    return {
        fecha: `${valor("year")}-${valor("month")}-${valor("day")}`,
        hora: `${valor("hour")}:${valor("minute")}:${valor("second")}`,
        instante: ahora.toISOString(),
    };
}

export default function VisitanteSalidaDialog({ visita, onClose, onRegistrada }: {
    visita: RegistroVisitante;
    onClose: () => void;
    onRegistrada: (registro: RegistroVisitante) => void;
}) {
    const [inicial] = useState(valoresIniciales);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState("");
    const [puedeActualizarAutorizacion, setPuedeActualizarAutorizacion] = useState(false);
    const [avisoFirma, setAvisoFirma] = useState<AvisoFirmaSalidaVisitante | null>(null);
    const [cargandoAviso, setCargandoAviso] = useState(true);
    const [errorAviso, setErrorAviso] = useState("");
    const [revisionAviso, setRevisionAviso] = useState(0);
    const [autorizaFirma, setAutorizaFirma] = useState(false);
    const [firma, setFirma] = useState<FirmaVisualSeleccionada | null>(null);
    const [errorFirma, setErrorFirma] = useState("");
    const firmaRef = useRef<HTMLDivElement | null>(null);
    const enviando = useRef(false);

    useEffect(() => {
        const controller = new AbortController();
        setCargandoAviso(true);
        setErrorAviso("");
        void obtenerAvisoFirmaSalidaVisitante(controller.signal).then((data) => {
            if (controller.signal.aborted) return;
            if (!data.version?.trim() || !data.autorizacionFirma?.trim()) throw new Error("Autorización de firma no disponible.");
            setAvisoFirma(data);
        }).catch(() => {
            if (controller.signal.aborted) return;
            setAvisoFirma(null);
            setErrorAviso("No fue posible consultar la autorización de firma. Puede volver a intentarlo o confirmar la salida sin firma.");
        }).finally(() => {
            if (!controller.signal.aborted) setCargandoAviso(false);
        });
        return () => controller.abort();
    }, [revisionAviso]);

    const confirmar = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (enviando.current) return;
        setError("");
        setPuedeActualizarAutorizacion(false);
        if (!event.currentTarget.reportValidity()) return;
        const datos = new FormData(event.currentTarget);
        const fechaInformada = String(datos.get("fechaSalida") ?? "");
        const horaInformada = String(datos.get("horaSalida") ?? "");
        const horaConSegundos = horaInformada.length === 5 ? `${horaInformada}:00` : horaInformada;
        // Colombia uses UTC−05:00. Explicit offset avoids the device's time zone.
        // Keep the initial instant's milliseconds when the operator has not edited it.
        const fechaSalida = fechaInformada === inicial.fecha && horaConSegundos === inicial.hora
            ? inicial.instante : `${fechaInformada}T${horaInformada}-05:00`;
        if (!Number.isFinite(Date.parse(fechaSalida))) {
            setError("Complete una fecha y hora válidas.");
            return;
        }
        if (autorizaFirma && (!avisoFirma || !firma || firma.file.size > 128 * 1024)) {
            setErrorFirma("Dibuje la firma de salida (máximo 128 KiB) o desmarque la autorización para continuar sin firma.");
            firmaRef.current?.focus();
            return;
        }
        setErrorFirma("");
        enviando.current = true;
        setGuardando(true);
        try {
            onRegistrada(await registrarSalidaVisitante(visita.id, {
                fechaSalida,
                autorizaFirmaSalida: autorizaFirma,
                firmaSalidaBase64: autorizaFirma && firma ? firma.dataUrl.split(",")[1] : null,
                firmaSalidaVersion: autorizaFirma && avisoFirma ? avisoFirma.version : null,
            }));
        } catch (cause) {
            const status = axios.isAxiosError(cause) ? cause.response?.status : undefined;
            setPuedeActualizarAutorizacion(status === 400 && autorizaFirma);
            setError(status === 400
                ? "Revise la fecha, la hora de Colombia y, si decidió firmar, la autorización y el dibujo. La salida debe ser igual o posterior al ingreso y no puede estar en el futuro."
                : status === 413 ? "La firma supera el tamaño permitido. Límpiela y vuelva a dibujarla o continúe sin firma."
                    : status === 403 ? "No tiene permiso para registrar salidas."
                    : status === 404 ? "La visita ya no está disponible. Actualice la bandeja."
                        : status === 409 ? "Esta visita no tiene seguimiento de salida. Actualice la bandeja."
                            : "No se pudo confirmar la salida. Puede reintentar: si ya se guardó, se conservará ese cierre.");
        } finally {
            enviando.current = false;
            setGuardando(false);
        }
    };

    return <Dialog.Root open size="lg" scrollBehavior="inside" closeOnInteractOutside={!guardando} closeOnEscape={!guardando}
        onOpenChange={({ open }) => { if (!open && !enviando.current) onClose(); }}>
        <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content maxH="calc(100dvh - 2rem)">
            <Box asChild display="flex" flexDirection="column" minH={0}>
            <form onSubmit={(event) => { void confirmar(event); }}>
                <Dialog.Header><Dialog.Title>Registrar salida</Dialog.Title></Dialog.Header>
                <Dialog.Body><Stack gap={4}>
                    <Text fontWeight="medium">{visita.nombreCompleto}</Text>
                    <Text fontSize="sm">Ingreso: {fechaLegible.format(new Date(visita.fechaRegistro))} (Colombia).</Text>
                    <SimpleGrid columns={{ base: 1, sm: 2 }} gap={4}>
                        <Field.Root required><Field.Label htmlFor="visitante-fecha-salida">Fecha de salida informada</Field.Label>
                            <Input id="visitante-fecha-salida" name="fechaSalida" type="date" required defaultValue={inicial.fecha} disabled={guardando} />
                        </Field.Root>
                        <Field.Root required><Field.Label htmlFor="visitante-hora-salida">Hora de salida informada</Field.Label>
                            <Input id="visitante-hora-salida" name="horaSalida" type="time" step={1} required defaultValue={inicial.hora} disabled={guardando} />
                        </Field.Root>
                    </SimpleGrid>
                    <Text fontSize="sm" color="fg.muted">Hora de Colombia. Puede informar una salida anterior. Se guardarán también el momento de confirmación y su usuario. El cierre no podrá modificarse.</Text>
                    <Stack as="section" aria-labelledby="visitante-firma-salida-titulo" gap={3}>
                        <Heading as="h3" id="visitante-firma-salida-titulo" size="sm">Firma de salida del visitante (opcional)</Heading>
                        <Text fontSize="sm" color="fg.muted">La firma corresponde a esta salida. Puede confirmar sin firma.</Text>
                        {cargandoAviso && <Text role="status" fontSize="sm"><Spinner size="xs" mr={2} />Consultando autorización de firma…</Text>}
                        {errorAviso && <Stack gap={2}>
                            <Text role="alert" fontSize="sm" color="fg.error">{errorAviso}</Text>
                            <Button type="button" size="sm" variant="outline" alignSelf="start" disabled={guardando || cargandoAviso}
                                onClick={() => setRevisionAviso((value) => value + 1)}>Volver a consultar autorización</Button>
                        </Stack>}
                        {avisoFirma && <Checkbox.Root checked={autorizaFirma} disabled={guardando || cargandoAviso}
                            onCheckedChange={({ checked }) => { setAutorizaFirma(checked === true); setFirma(null); setErrorFirma(""); }}>
                            <Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label>{avisoFirma.autorizacionFirma}</Checkbox.Label>
                        </Checkbox.Root>}
                        {autorizaFirma && <Box ref={firmaRef} tabIndex={-1}>
                            <FirmaCanvas disabled={guardando} onError={setError} onChange={(value) => { setFirma(value); setErrorFirma(""); }} />
                            <Text fontSize="sm" color="fg.muted">Para continuar sin firma, desmarque la autorización; se borrará el dibujo.</Text>
                            {errorFirma && <Text role="alert" color="fg.error" fontSize="sm">{errorFirma}</Text>}
                        </Box>}
                    </Stack>
                    {error && <Text role="alert" color="fg.error">{error}</Text>}
                    {puedeActualizarAutorizacion && <Stack gap={2}>
                        <Text fontSize="sm" color="fg.muted">Si la autorización cambió, actualícela antes de volver a firmar. Esta acción conserva la fecha y la hora, pero borra el dibujo y exige una nueva autorización.</Text>
                        <Button type="button" size="sm" variant="outline" alignSelf="start" disabled={guardando || cargandoAviso}
                            onClick={() => {
                                setAutorizaFirma(false); setFirma(null); setErrorFirma(""); setAvisoFirma(null);
                                setError(""); setPuedeActualizarAutorizacion(false); setRevisionAviso((value) => value + 1);
                            }}>Actualizar autorización y borrar dibujo</Button>
                    </Stack>}
                </Stack></Dialog.Body>
                <Dialog.Footer>
                    <Button type="button" variant="outline" disabled={guardando} onClick={onClose}>Cancelar</Button>
                    <Button type="submit" colorPalette="teal" loading={guardando} loadingText="Confirmando" disabled={guardando}>Confirmar salida</Button>
                </Dialog.Footer>
            </form>
            </Box>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Cerrar registro de salida" size="sm" disabled={guardando} /></Dialog.CloseTrigger>
        </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>;
}
