import { Alert, Badge, Box, Button, CloseButton, Dialog, Field, Flex, Heading, Input, Portal, SimpleGrid, Stack, Switch, Text } from "@chakra-ui/react";
import { useEffect, useId, useRef, useState } from "react";
import type { Node } from "@xyflow/react";
import { LuSearch, LuX } from "react-icons/lu";
import type { Categoria } from "../../types";
import { ALMACEN_GENERAL_ID } from "./RutaProcesoCatDesignerLogic";
import type { RutaProcesoNodeData, SemiterminadoRutaOption, SemiterminadoRutaRol } from "./types";
import ProcesoProduccionRutaPicker from "./ProcesoProduccionRutaPicker";
import SemiterminadoRutaPicker from "./SemiterminadoRutaPicker";

interface Props {
    node: Node<RutaProcesoNodeData>;
    categoria: Categoria;
    versionNumber?: number | null;
    rolesSchemaVersion: 1 | null;
    readOnly: boolean;
    consumedElsewhere: string[];
    onClose: () => void;
    onApply: (data: RutaProcesoNodeData) => void;
}

export default function RutaProcesoNodeParametersDialog({ node, categoria, versionNumber, rolesSchemaVersion, readOnly, consumedElsewhere, onClose, onApply }: Props) {
    const id = useId();
    const contentRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const produceRef = useRef<HTMLButtonElement>(null);
    const consumeRef = useRef<HTMLButtonElement>(null);
    const processRef = useRef<HTMLButtonElement>(null);
    const returnFocus = useRef(document.activeElement as HTMLElement | null);
    const [fullscreenElement, setFullscreenElement] = useState(() => document.fullscreenElement as HTMLElement | null);
    const [draft, setDraft] = useState<RutaProcesoNodeData>(() => ({ ...node.data, semiterminadoIds: [...(node.data.semiterminadoIds ?? [])], semiterminadoProducidoIds: [...(node.data.semiterminadoProducidoIds ?? [])] }));
    const [picker, setPicker] = useState<SemiterminadoRutaRol | null>(null);
    const [processOpen, setProcessOpen] = useState(false);
    const [known, setKnown] = useState<Record<string, SemiterminadoRutaOption>>(() => Object.fromEntries([...(node.data.semiterminadosProducidos ?? []), ...(node.data.semiterminadosConsumidos ?? [])].map(item => [item.productoId, item])));
    const almacen = draft.areaOperativaId === ALMACEN_GENERAL_ID;
    const produced = draft.semiterminadoProducidoIds ?? [];
    const consumed = draft.semiterminadoIds ?? [];
    const overlap = produced.some(productoId => consumed.includes(productoId));
    const patch = (value: Partial<RutaProcesoNodeData>) => setDraft(previous => ({ ...previous, ...value }));

    useEffect(() => {
        const sync = () => setFullscreenElement(document.fullscreenElement as HTMLElement | null);
        document.addEventListener("fullscreenchange", sync);
        return () => document.removeEventListener("fullscreenchange", sync);
    }, []);

    const roleColumn = (rol: SemiterminadoRutaRol) => {
        const produce = rol === "PRODUCE";
        const ids = produce ? produced : consumed;
        const blocked = readOnly || (produce && rolesSchemaVersion !== 1);
        return <Stack gap={3} minW={0} borderWidth="1px" borderRadius="lg" p={4}>
            <Flex gap={2} align="center"><Heading as="h3" size="sm">{produce ? "Produce" : "Consume"}</Heading><Badge variant="subtle">{ids.length}</Badge></Flex>
            <Text fontSize="sm" color="fg.muted">{produce ? "Semiterminados que produce esta área para esta ruta. Incluye los de OF propia y las etapas integradas." : "Semiterminados físicos de las recetas que se reciben por lote en esta etapa de la OP."}</Text>
            {!readOnly && <Button ref={produce ? produceRef : consumeRef} variant="outline" size="sm" disabled={blocked} onClick={() => setPicker(rol)}><LuSearch aria-hidden="true" />{produce ? "Seleccionar para producir" : "Seleccionar para consumir"}</Button>}
            {ids.length ? <Stack as="ul" listStyleType="none" gap={0} m={0} p={0} maxH="64" overflowY="auto">
                {ids.map(productoId => {
                    const info = known[productoId];
                    return <Flex as="li" key={productoId} gap={2} align="start" py={3} borderBottomWidth="1px">
                        <Box flex="1" minW={0}><Text fontWeight="medium" overflowWrap="anywhere">{info?.nombre ?? productoId}</Text><Text fontSize="xs" color="fg.muted">{productoId}{info ? ` · ${info.unidadMedida}` : ""}</Text>{info && <Badge mt={1} variant="subtle">{info.requiereOrdenFabricacion ? "Con OF propia" : "Etapa integrada"}</Badge>}</Box>
                        {!readOnly && <Button variant="ghost" size="xs" aria-label={`Quitar ${info?.nombre ?? productoId} de ${produce ? "Produce" : "Consume"}`} disabled={blocked} onClick={() => patch(produce ? { semiterminadoProducidoIds: produced.filter(value => value !== productoId) } : { semiterminadoIds: consumed.filter(value => value !== productoId) })}><LuX aria-hidden="true" />Quitar</Button>}
                    </Flex>;
                })}
            </Stack> : <Text fontSize="sm" color="fg.muted">Sin semiterminados asignados.</Text>}
        </Stack>;
    };

    return <Dialog.Root open size="xl" scrollBehavior="inside" initialFocusEl={() => closeRef.current} finalFocusEl={() => returnFocus.current?.isConnected ? returnFocus.current : null} closeOnInteractOutside={false} onOpenChange={({ open }) => { if (!open && !picker && !processOpen) onClose(); }}>
        <Portal container={fullscreenElement ? { current: fullscreenElement } : undefined}>
            <Dialog.Backdrop zIndex={10002} />
            <Dialog.Positioner zIndex={10003} className="nodrag nopan nowheel" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key !== "Escape") event.stopPropagation(); }}>
                <Dialog.Content ref={contentRef} maxW="5xl">
                    <Dialog.Header flexDirection="column" alignItems="start" gap={1} pe={12}>
                        <Dialog.Title>Parámetros del nodo · {draft.areaOperativaNombre ?? draft.label}</Dialog.Title>
                        <Dialog.Description>{categoria.categoriaNombre} · {versionNumber ? `Ruta v${versionNumber}` : "Ruta nueva"} · {readOnly ? "Solo lectura" : "Cambios en borrador"}</Dialog.Description>
                    </Dialog.Header>
                    <Dialog.CloseTrigger asChild><CloseButton ref={closeRef} size="sm" aria-label="Cerrar parámetros del nodo" /></Dialog.CloseTrigger>
                    <Dialog.Body>
                        <Stack gap={5}>
                            <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                                <Field.Root disabled={readOnly}><Field.Label htmlFor={`${id}-duration`}>Duración estimada (min)</Field.Label><Input id={`${id}-duration`} type="number" min={0} step={1} value={draft.duracionEstimadaMinutos ?? 0} onChange={event => patch({ duracionEstimadaMinutos: Math.max(0, Number.parseInt(event.target.value, 10) || 0) })} /></Field.Root>
                                <Field.Root disabled={readOnly}><Field.Label htmlFor={`${id}-jornada`}>Requiere jornada laboral</Field.Label><Switch.Root checked={draft.requiereJornadaLaboral !== false} disabled={readOnly} onCheckedChange={({ checked }) => patch({ requiereJornadaLaboral: checked })}><Switch.HiddenInput id={`${id}-jornada`} /><Switch.Control><Switch.Thumb /></Switch.Control><Switch.Label>{draft.requiereJornadaLaboral === false ? "Proceso continuo" : "Dentro de la jornada"}</Switch.Label></Switch.Root></Field.Root>
                            </SimpleGrid>
                            {almacen ? <Text color="fg.muted">Almacén General no ejecuta un proceso productivo ni tiene roles de semiterminados.</Text> : <>
                                <Box borderWidth="1px" borderRadius="md" p={3}>
                                    <Text fontWeight="medium">Proceso de producción</Text><Text>{draft.procesoProduccionNombre ?? "Sin proceso asignado"}</Text>
                                    {draft.procesoProduccionId != null && <Badge mt={1} colorPalette={draft.poeVigenteDisponible ? "green" : "orange"}>{draft.poeVigenteDisponible ? `POE vigente v${draft.poeVigenteVersion}` : "Sin POE vigente"}</Badge>}
                                    {!readOnly && <Flex gap={2} mt={3}><Button ref={processRef} size="sm" variant="outline" onClick={() => setProcessOpen(true)}>{draft.procesoProduccionId == null ? "Asignar proceso" : "Cambiar proceso"}</Button><Button size="sm" variant="ghost" disabled={draft.procesoProduccionId == null} onClick={() => patch({ procesoProduccionId: null, procesoProduccionNombre: null, poeVigenteDisponible: false, poeVigenteVersion: null })}>Quitar proceso</Button></Flex>}
                                    {draft.procesoProduccionId != null && !draft.poeVigenteDisponible && <Text mt={2} fontSize="sm" color="fg.muted">Puede guardarse sin POE. Las OP conservarán la disponibilidad del documento al emitirse.</Text>}
                                </Box>
                                {rolesSchemaVersion !== 1 && <Alert.Root status="info"><Alert.Indicator /><Alert.Content>Esta versión conserva las reglas anteriores. Adopta los roles por nodo desde la ruta para configurar Produce y guardar una nueva versión.</Alert.Content></Alert.Root>}
                                <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>{roleColumn("PRODUCE")}{roleColumn("CONSUME")}</SimpleGrid>
                                {overlap && <Text role="alert" color="fg.error">El mismo semiterminado no puede aparecer en Produce y Consume dentro de este nodo.</Text>}
                                {rolesSchemaVersion === 1 && <Text fontSize="sm" color="fg.muted">La etapa se omite solo cuando el semiterminado requerido se fabrica en una OF propia y este nodo no tiene consumo ni trabajo de la OP pendiente. Una etapa integrada en Produce no activa esta omisión. La decisión se conserva al emitir cada OP.</Text>}
                            </>}
                        </Stack>
                    </Dialog.Body>
                    <Dialog.Footer justifyContent="space-between" flexWrap="wrap" gap={3}>
                        <Text fontSize="xs" color="fg.muted" maxW="sm">{readOnly ? "La configuración pertenece a esta versión de la ruta." : "Aplicar conserva el borrador. Después guarda una nueva versión de la ruta."}</Text>
                        <Flex gap={2}><Button variant="ghost" onClick={onClose}>{readOnly ? "Cerrar" : "Cancelar"}</Button>{!readOnly && <Button colorPalette="purple" disabled={overlap} onClick={() => onApply({ ...draft, semiterminadosProducidos: produced.flatMap(value => known[value] ? [known[value]] : []), semiterminadosConsumidos: consumed.flatMap(value => known[value] ? [known[value]] : []) })}>Aplicar al borrador</Button>}</Flex>
                    </Dialog.Footer>
                    {picker && <SemiterminadoRutaPicker categoriaId={categoria.categoriaId} rol={picker} selectedIds={picker === "PRODUCE" ? produced : consumed} disabledReasons={picker === "PRODUCE"
                        ? Object.fromEntries(consumed.map(value => [value, "Ya está asignado a Consume en este nodo."]))
                        : { ...Object.fromEntries(consumedElsewhere.map(value => [value, "Ya se consume en otra área de esta ruta."])), ...Object.fromEntries(produced.map(value => [value, "Ya está asignado a Produce en este nodo."])) }} container={contentRef} finalFocusEl={() => picker === "PRODUCE" ? produceRef.current : consumeRef.current} onClose={() => setPicker(null)} onConfirm={(ids, options) => {
                        setKnown(previous => ({ ...previous, ...Object.fromEntries(options.map(item => [item.productoId, item])) }));
                        patch(picker === "PRODUCE" ? { semiterminadoProducidoIds: ids } : { semiterminadoIds: ids });
                        setPicker(null);
                    }} />}
                    <ProcesoProduccionRutaPicker isOpen={processOpen} onClose={() => setProcessOpen(false)} currentProcesoId={draft.procesoProduccionId} portalContainer={contentRef} finalFocusEl={() => processRef.current} onSelect={process => patch({ procesoProduccionId: process.procesoId, procesoProduccionNombre: process.nombre, poeVigenteDisponible: process.poeVigenteDisponible, poeVigenteVersion: process.poeVigenteVersion })} />
                </Dialog.Content>
            </Dialog.Positioner>
        </Portal>
    </Dialog.Root>;
}
