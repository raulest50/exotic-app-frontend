import { useEffect, useId, useState } from "react";
import { Alert, Badge, Box, Button, Checkbox, CloseButton, Dialog, Field, Flex, Grid, Input, Portal, Spinner, Text, VStack } from "@chakra-ui/react";
import { buscarSemiterminadosMpsOf, type MpsOfSemiterminado } from "./mpsFabricacionApi";
import { apiError, formatQuantity } from "./mpsFabricacion.utils";

export default function SemiterminadoPickerMpsFabricacion({ isOpen, onClose, onSelect, alreadySelectedIds = [], dayLabel, disabled = false }: {
    isOpen: boolean; onClose: () => void; onSelect: (items: MpsOfSemiterminado[]) => boolean;
    alreadySelectedIds?: readonly string[]; dayLabel: string; disabled?: boolean;
}) {
    const id = useId();
    const [search, setSearch] = useState("");
    const [by, setBy] = useState<"NOMBRE" | "ID">("NOMBRE");
    const [query, setQuery] = useState({ search: "", by: "NOMBRE" as "NOMBRE" | "ID", page: 0, retry: 0 });
    const [results, setResults] = useState<MpsOfSemiterminado[]>([]);
    const [selected, setSelected] = useState<MpsOfSemiterminado[]>([]);
    const [pages, setPages] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    useEffect(() => {
        if (!isOpen) {
            setSearch(""); setBy("NOMBRE"); setSelected([]); setResults([]);
            setQuery({ search: "", by: "NOMBRE", page: 0, retry: 0 });
        }
    }, [isOpen]);
    useEffect(() => {
        if (!isOpen) return;
        const controller = new AbortController();
        setLoading(true); setError("");
        buscarSemiterminadosMpsOf(query.search, query.by, query.page, controller.signal)
            .then(response => { if (!controller.signal.aborted) { setResults(response.content); setPages(response.totalPages); } })
            .catch(err => { if (!controller.signal.aborted) { setError(apiError(err)); setResults([]); } })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [isOpen, query]);
    const already = new Set(alreadySelectedIds);
    const selection = selected.filter(item => !already.has(item.productoId));
    const searchNow = () => setQuery(old => ({ search: search.trim(), by, page: 0, retry: old.retry + 1 }));
    const toggle = (item: MpsOfSemiterminado, checked: boolean) => setSelected(old => checked
        ? old.some(option => option.productoId === item.productoId) ? old : [...old, item]
        : old.filter(option => option.productoId !== item.productoId));
    return <Dialog.Root open={isOpen} size="xl" scrollBehavior="inside" onOpenChange={event => { if (!event.open) onClose(); }}>
        <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content maxW="6xl" w="calc(100vw - 2rem)" maxH="calc(100dvh - 2rem)">
            <Dialog.Header flexDirection="column" alignItems="start" gap="1" pr="12"><Dialog.Title>Seleccionar semiterminados para MPS OF</Dialog.Title><Text fontSize="sm" color="fg.muted">Día de entrega: {dayLabel}</Text></Dialog.Header>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Cerrar selección de semiterminados" /></Dialog.CloseTrigger>
            <Dialog.Body><Grid templateColumns={{ base: "minmax(0, 1fr)", md: "minmax(0, 2fr) minmax(15rem, 1fr)" }} gap={4}>
                <Box minW={0}>
                    <Flex align="center" gap={3} wrap="wrap" mb={3}><Text fontWeight="medium">Buscar por:</Text>
                        <Button size="sm" colorPalette={by === "NOMBRE" ? "blue" : "gray"} onClick={() => setBy("NOMBRE")}>Nombre</Button>
                        <Button size="sm" colorPalette={by === "ID" ? "blue" : "gray"} onClick={() => setBy("ID")}>ID</Button>
                    </Flex>
                    <Field.Root><Field.Label htmlFor={`${id}-search`}>Texto de búsqueda</Field.Label><Flex gap={2} w="full">
                        <Input id={`${id}-search`} value={search} placeholder={by === "NOMBRE" ? "Buscar por nombre" : "Buscar por código"} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === "Enter") searchNow(); }} />
                        <Button loading={loading} loadingText="Buscando" onClick={searchNow}>Buscar</Button>
                    </Flex></Field.Root>
                    {error && <Alert.Root status="error" mt={3}><Alert.Indicator /><Text>{error}</Text><Button size="sm" onClick={searchNow}>Reintentar</Button></Alert.Root>}
                    <VStack align="stretch" gap={2} maxH="360px" overflowY="auto" mt={4}>
                        {loading ? <Flex justify="center" py={12}><Spinner aria-label="Buscando semiterminados" /></Flex> : results.length === 0 ? <Text color="fg.muted">No se encontraron semiterminados.</Text> : results.map(item => {
                            const added = already.has(item.productoId);
                            const checked = added || selection.some(option => option.productoId === item.productoId);
                            return <Box key={item.productoId} borderWidth="1px" rounded="md" p={3} bg={checked ? "blue.subtle" : "bg.panel"}>
                                <Checkbox.Root checked={checked} disabled={disabled || added || !item.seleccionable} onCheckedChange={event => toggle(item, event.checked === true)} alignItems="start" w="full">
                                    <Checkbox.HiddenInput aria-label={`Seleccionar ${item.productoId} · ${item.nombre}`} /><Checkbox.Control mt={1}><Checkbox.Indicator /></Checkbox.Control>
                                    <Checkbox.Label fontWeight="semibold">{item.nombre}</Checkbox.Label>
                                </Checkbox.Root>
                                <Text fontSize="sm" color="fg.muted">ID: {item.productoId}</Text>
                                <Flex mt={2} gap={2} wrap="wrap"><Badge colorPalette={item.loteSize ? "blue" : "orange"}>Lote {item.loteSize ? formatQuantity(item.loteSize) : "sin configurar"} {item.unidadMedida}</Badge><Badge colorPalette={item.tiempoDiasFabricacion == null ? "orange" : "cyan"}>{item.tiempoDiasFabricacion == null ? "Plazo sin configurar" : `${item.tiempoDiasFabricacion} días fabricación`}</Badge><Badge colorPalette="green">Prefijo {item.prefijoLote ?? "—"}</Badge>{added && <Badge>Ya agregado</Badge>}</Flex>
                                {!item.seleccionable && <Text fontSize="sm" color="orange.fg" mt={2}>{item.motivoBloqueo ?? "Configuración incompleta para MPS OF."}</Text>}
                            </Box>;
                        })}
                    </VStack>
                    {pages > 1 && <Flex gap={3} align="center" justify="center" mt={3}><Button size="sm" variant="outline" disabled={loading || query.page === 0} onClick={() => setQuery(old => ({ ...old, page: old.page - 1 }))}>Anterior</Button><Text>Página {query.page + 1} de {pages}</Text><Button size="sm" variant="outline" disabled={loading || query.page + 1 >= pages} onClick={() => setQuery(old => ({ ...old, page: old.page + 1 }))}>Siguiente</Button></Flex>}
                </Box>
                <Box borderWidth="1px" rounded="md" p={3} bg="bg.subtle" minW={0}>
                    <Text fontWeight="bold">Selección para agregar</Text><Text fontSize="sm" color="fg.muted" mb={3}>{selection.length} semiterminados · la selección se conserva al buscar y paginar.</Text>
                    <VStack align="stretch" gap={2}>{selection.map(item => <Box key={item.productoId} p={2} bg="bg.panel" borderWidth="1px" rounded="md"><Text fontWeight="semibold" fontSize="sm">{item.nombre}</Text><Text fontSize="xs">{item.productoId}</Text><Button size="xs" variant="plain" colorPalette="red" onClick={() => toggle(item, false)} aria-label={`Quitar ${item.productoId} de la selección`}>Quitar</Button></Box>)}</VStack>
                    {!selection.length && <Text color="fg.muted" fontSize="sm">Seleccione uno o más semiterminados.</Text>}
                </Box>
            </Grid></Dialog.Body>
            <Dialog.Footer gap={3}><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button colorPalette="blue" disabled={disabled || !selection.length} onClick={() => { if (onSelect(selection)) onClose(); }}>Agregar seleccionados ({selection.length})</Button></Dialog.Footer>
        </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>;
}
