import { useEffect, useRef, useState, type FormEvent } from "react";
import axios from "axios";
import { Badge, Box, Button, Checkbox, Field, Fieldset, Flex, Heading, Input, Spinner, Stack, Text, Textarea } from "@chakra-ui/react";
import { useAppToast } from "@/components/ui/use-app-toast";
import { guardarConfiguracionVisitantes, obtenerConfiguracionVisitantes } from "../../GestionHumana/Visitantes/visitantesApi";
import type { VisitantesConfiguracion, VisitantesConfiguracionRequest } from "../../GestionHumana/Visitantes/types";

type CampoTexto = "responsable" | "contacto" | "telefono" | "politicaTexto";
type ErroresFormulario = Partial<Record<CampoTexto, string>>;

const CAMPOS_CONTACTO: Array<{ campo: Exclude<CampoTexto, "politicaTexto">; label: string; maxLength: number }> = [
    { campo: "responsable", label: "Responsable", maxLength: 160 },
    { campo: "contacto", label: "Correo o dirección de contacto", maxLength: 200 },
    { campo: "telefono", label: "Teléfono", maxLength: 60 },
];

function borradorDesdeConfiguracion(configuracion: VisitantesConfiguracion): VisitantesConfiguracionRequest {
    return {
        version: configuracion.version,
        habilitado: configuracion.habilitado,
        responsable: configuracion.responsable,
        contacto: configuracion.contacto,
        telefono: configuracion.telefono,
        politicaTexto: configuracion.politicaTexto,
    };
}

function validarBorrador(borrador: VisitantesConfiguracionRequest): ErroresFormulario {
    const errores: ErroresFormulario = {};
    const campos = [...CAMPOS_CONTACTO, { campo: "politicaTexto" as const, label: "Política de tratamiento", maxLength: 12000 }];
    for (const { campo, label, maxLength } of campos) {
        const texto = borrador[campo].normalize("NFC").trim();
        if ([...texto].length > maxLength) errores[campo] = `${label}: use hasta ${maxLength} caracteres.`;
        else if (borrador.habilitado && !texto) errores[campo] = "Complete este campo para habilitar el registro público.";
    }
    return errores;
}

const fechaActualizacion = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short",
});

export default function VisitantesConfiguracionSection({ canEdit }: { canEdit: boolean }) {
    const toast = useAppToast();
    const [configuracion, setConfiguracion] = useState<VisitantesConfiguracion | null>(null);
    const [borrador, setBorrador] = useState<VisitantesConfiguracionRequest | null>(null);
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [revision, setRevision] = useState(0);
    const [error, setError] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [conflicto, setConflicto] = useState(false);
    const [erroresFormulario, setErroresFormulario] = useState<ErroresFormulario>({});
    const peticion = useRef<AbortController | null>(null);
    const envioEnCurso = useRef(false);

    useEffect(() => {
        const controller = new AbortController();
        peticion.current = controller;
        setCargando(true);
        setError("");
        setMensaje("");
        void obtenerConfiguracionVisitantes(controller.signal).then((data) => {
            if (controller.signal.aborted) return;
            setConfiguracion(data);
            setBorrador(borradorDesdeConfiguracion(data));
            setConflicto(false);
            setErroresFormulario({});
        }).catch((cause: unknown) => {
            if (controller.signal.aborted) return;
            setError(axios.isAxiosError(cause) && cause.response?.status === 403
                ? "No tiene permiso para consultar la configuración del registro de visitantes."
                : "No fue posible consultar la configuración. Puede volver a intentarlo.");
        }).finally(() => {
            if (!controller.signal.aborted) setCargando(false);
        });
        return () => controller.abort();
    }, [revision]);

    const cambiarTexto = (campo: CampoTexto, value: string) => {
        setBorrador((actual) => actual && ({ ...actual, [campo]: value }));
        setErroresFormulario((actual) => ({ ...actual, [campo]: undefined }));
        setMensaje("");
    };

    const guardar = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const controller = peticion.current;
        if (!canEdit || !borrador || cargando || conflicto || envioEnCurso.current || !controller || controller.signal.aborted) return;
        const errores = validarBorrador(borrador);
        setErroresFormulario(errores);
        setError("");
        setMensaje("");
        if (Object.keys(errores).length > 0) {
            toast({
                title: "Revise la configuración",
                description: "Corrija los campos señalados antes de guardar.",
                status: "warning",
                duration: 5000,
                isClosable: true,
            });
            const primerCampo = Object.keys(errores)[0];
            (event.currentTarget.elements.namedItem(primerCampo) as HTMLInputElement | HTMLTextAreaElement | null)?.focus();
            return;
        }
        envioEnCurso.current = true;
        setGuardando(true);
        try {
            const data = await guardarConfiguracionVisitantes({
                ...borrador,
                responsable: borrador.responsable.normalize("NFC").trim(),
                contacto: borrador.contacto.normalize("NFC").trim(),
                telefono: borrador.telefono.normalize("NFC").trim(),
                politicaTexto: borrador.politicaTexto.normalize("NFC").trim(),
            }, controller.signal);
            if (controller.signal.aborted) return;
            setConfiguracion(data);
            setBorrador(borradorDesdeConfiguracion(data));
            setMensaje("Configuración guardada. Los cambios se reflejan en el formulario público al abrirlo o volver a consultar su disponibilidad.");
            toast({
                title: "Configuración guardada",
                description: data.habilitado ? "El registro público de visitantes está habilitado." : "El registro público de visitantes está deshabilitado.",
                status: "success",
                duration: 5000,
                isClosable: true,
            });
        } catch (cause) {
            if (controller.signal.aborted) return;
            const status = axios.isAxiosError(cause) ? cause.response?.status : undefined;
            if (status === 409) {
                setConflicto(true);
                setError("Otra persona modificó esta configuración. Su borrador se conserva. Revise sus cambios antes de recargar la versión vigente; recargar descartará este borrador.");
                toast({
                    title: "La configuración cambió",
                    description: "Su borrador se conserva. Recargue la versión vigente antes de volver a guardar.",
                    status: "warning",
                    duration: 7000,
                    isClosable: true,
                });
            } else {
                const mensajeError = status === 403
                    ? "No tiene permiso para modificar la configuración del registro de visitantes."
                    : status === 400
                        ? "Revise los campos y sus límites. Para habilitar el registro debe completar responsable, contacto, teléfono y política."
                        : "No fue posible confirmar el guardado. El borrador se conserva. Recargue para comprobar la configuración vigente antes de volver a guardar.";
                setError(mensajeError);
                toast({
                    title: status === 400 ? "Revise la configuración" : "No se pudo guardar la configuración",
                    description: mensajeError,
                    status: status === 400 ? "warning" : "error",
                    duration: 7000,
                    isClosable: true,
                });
            }
        } finally {
            envioEnCurso.current = false;
            if (!controller.signal.aborted) setGuardando(false);
        }
    };

    return <Stack as="section" aria-labelledby="visitantes-configuracion-titulo" gap={4} minW={0}>
        <Box>
            <Heading as="h2" id="visitantes-configuracion-titulo" size="lg">Registro de visitantes</Heading>
            <Text color="fg.muted">Configure los datos de contacto y la política que leerá la persona antes de autorizar el registro de su visita.</Text>
        </Box>
        {cargando && <Flex role="status" align="center" gap={2}><Spinner size="sm" /><Text>Consultando configuración…</Text></Flex>}
        {error && <Text role="alert" color="fg.error">{error}</Text>}
        {mensaje && <Text role="status" color="fg.success">{mensaje}</Text>}
        {configuracion && <Flex gap={3} wrap="wrap" align="center">
            <Badge colorPalette={configuracion.actualizadoEn && configuracion.habilitado ? "green" : "gray"}>{configuracion.actualizadoEn === null
                ? "Configuración pendiente de guardar"
                : configuracion.habilitado ? "Registro público habilitado" : "Registro público deshabilitado"}</Badge>
            <Text fontSize="sm" color="fg.muted">Versión {configuracion.version}</Text>
            {configuracion.actualizadoEn && <Text fontSize="sm" color="fg.muted">Última actualización: {fechaActualizacion.format(new Date(configuracion.actualizadoEn))}{configuracion.actualizadoPor ? ` por ${configuracion.actualizadoPor}` : ""}.</Text>}
        </Flex>}
        {borrador && <form noValidate onSubmit={(event) => { void guardar(event); }}>
            <Fieldset.Root disabled={cargando || guardando} gap={4}>
                {!canEdit && <Text fontSize="sm" color="fg.muted">Tiene acceso de consulta. La edición requiere nivel 2 en Registro de visitantes.</Text>}
                <Checkbox.Root checked={borrador.habilitado} disabled={!canEdit || cargando || guardando}
                    onCheckedChange={({ checked }) => { setBorrador((actual) => actual && ({ ...actual, habilitado: checked === true })); setErroresFormulario({}); setMensaje(""); }}>
                    <Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label>Habilitar registro público</Checkbox.Label>
                </Checkbox.Root>
                <Text fontSize="sm" color="fg.muted">Puede guardar un borrador con el registro deshabilitado. Para habilitarlo, complete los cuatro campos y revise la política antes de guardar.</Text>
                {CAMPOS_CONTACTO.map(({ campo, label, maxLength }) => <Field.Root key={campo} required={borrador.habilitado} invalid={!!erroresFormulario[campo]}>
                    <Field.Label htmlFor={`visitantes-configuracion-${campo}`}>{label}</Field.Label>
                    <Input id={`visitantes-configuracion-${campo}`} name={campo} value={borrador[campo]}
                        readOnly={!canEdit} onChange={(event) => cambiarTexto(campo, event.target.value)} />
                    <Field.HelperText>Hasta {maxLength} caracteres.</Field.HelperText>
                    <Field.ErrorText>{erroresFormulario[campo]}</Field.ErrorText>
                </Field.Root>)}
                <Field.Root required={borrador.habilitado} invalid={!!erroresFormulario.politicaTexto}>
                    <Field.Label htmlFor="visitantes-configuracion-politica">Política de tratamiento</Field.Label>
                    <Textarea id="visitantes-configuracion-politica" name="politicaTexto" value={borrador.politicaTexto} minH="280px" rows={12}
                        readOnly={!canEdit} onChange={(event) => cambiarTexto("politicaTexto", event.target.value)} />
                    <Field.HelperText>Texto de hasta 12.000 caracteres. Se conservarán los saltos de línea y se mostrará directamente en el formulario público al habilitarlo.</Field.HelperText>
                    <Field.ErrorText>{erroresFormulario.politicaTexto}</Field.ErrorText>
                </Field.Root>
                {canEdit && <Flex gap={3} justify="flex-end" wrap="wrap">
                    <Button type="submit" colorPalette="teal" loading={guardando} loadingText="Guardando…" aria-busy={guardando} disabled={cargando || guardando || conflicto}>Guardar configuración</Button>
                </Flex>}
            </Fieldset.Root>
        </form>}
        <Box>
            <Button type="button" variant="outline" disabled={cargando || guardando}
                onClick={() => { if (!envioEnCurso.current) setRevision((actual) => actual + 1); }}>
                {borrador ? "Recargar y descartar borrador" : "Volver a consultar configuración"}
            </Button>
            {borrador && <Text fontSize="sm" color="fg.muted" mt={2}>Recargar reemplaza los datos del formulario por la configuración guardada.</Text>}
        </Box>
    </Stack>;
}
