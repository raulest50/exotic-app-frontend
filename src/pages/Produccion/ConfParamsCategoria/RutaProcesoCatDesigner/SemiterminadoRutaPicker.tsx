import { Alert, Badge, Box, Button, Checkbox, CloseButton, Dialog, Field, Flex, Input, NativeSelect, Portal, Spinner, Stack, Text } from "@chakra-ui/react";
import axios from "axios";
import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { LuSearch } from "react-icons/lu";
import EndPointsURL from "../../../../api/EndPointsURL";
import type { SemiterminadoFabricacionFilter, SemiterminadoRutaOption, SemiterminadoRutaPage, SemiterminadoRutaRol, SemiterminadoSearchMode } from "./types";

interface Props {
    categoriaId: number;
    rol: SemiterminadoRutaRol;
    selectedIds: string[];
    disabledReasons: Record<string, string>;
    container: RefObject<HTMLDivElement | null>;
    finalFocusEl: () => HTMLElement | null;
    onClose: () => void;
    onConfirm: (ids: string[], options: SemiterminadoRutaOption[]) => void;
}

const PAGE_SIZE = 20;

/** Both roles share the same server-paginated catalogue and keyboard-accessible selection. */
export default function SemiterminadoRutaPicker({ categoriaId, rol, selectedIds, disabledReasons, container, finalFocusEl, onClose, onConfirm }: Props) {
    const fieldId = useId();
    const searchRef = useRef<HTMLInputElement>(null);
    const [selection, setSelection] = useState(() => new Set(selectedIds));
    const [search, setSearch] = useState("");
    const [searchMode, setSearchMode] = useState<SemiterminadoSearchMode>("NAME_CONTAINS");
    const [fabricacionFilter, setFabricacionFilter] = useState<SemiterminadoFabricacionFilter>("ALL");
    const [query, setQuery] = useState({ search: "", searchMode: "NAME_CONTAINS" as SemiterminadoSearchMode, fabricacionFilter: "ALL" as SemiterminadoFabricacionFilter, page: 0, attempt: 0 });
    const queryKey = JSON.stringify(query);
    const [result, setResult] = useState<{ key: string; page?: SemiterminadoRutaPage; error?: string } | null>(null);
    const [known, setKnown] = useState<Record<string, SemiterminadoRutaOption>>({});
    const endpoint = useMemo(() => `${new EndPointsURL().get_ruta_proceso_cat.replace("{categoriaId}", String(categoriaId))}/semiterminados-catalogo`, [categoriaId]);
    const blocked = useMemo(() => new Set(Object.keys(disabledReasons)), [disabledReasons]);
    const loading = result?.key !== queryKey;
    const page = !loading ? result?.page : undefined;
    const error = !loading ? result?.error : undefined;

    useEffect(() => {
        const controller = new AbortController();
        void axios.get<SemiterminadoRutaPage>(endpoint, {
            params: { search: query.search, searchMode: query.searchMode, fabricacionFilter: query.fabricacionFilter, page: query.page, rol, size: PAGE_SIZE }, withCredentials: true, signal: controller.signal,
        }).then(({ data }) => {
            if (controller.signal.aborted) return;
            setResult({ key: queryKey, page: data });
            setKnown(previous => ({ ...previous, ...Object.fromEntries(data.content.map(item => [item.productoId, item])) }));
        }).catch((cause: unknown) => {
            if (controller.signal.aborted || axios.isCancel(cause)) return;
            const message = axios.isAxiosError<{ message?: string }>(cause) ? cause.response?.data?.message : undefined;
            setResult({ key: queryKey, error: message || "No se pudo consultar el catálogo. Vuelve a intentar." });
        });
        return () => controller.abort();
    }, [endpoint, query, queryKey, rol]);

    const applySearch = () => setQuery(previous => ({ search: search.trim(), searchMode, fabricacionFilter, page: 0, attempt: previous.attempt + 1 }));
    return <Dialog.Root open size="xl" scrollBehavior="inside" initialFocusEl={() => searchRef.current} finalFocusEl={finalFocusEl} onOpenChange={({ open }) => { if (!open) onClose(); }}>
        <Portal container={container}>
            <Dialog.Backdrop zIndex={10005} />
            <Dialog.Positioner zIndex={10006} className="nodrag nopan nowheel">
                <Dialog.Content maxW="4xl">
                    <Dialog.Header flexDirection="column" alignItems="start" gap={1} pe={12}>
                        <Dialog.Title>Seleccionar semiterminados · {rol === "PRODUCE" ? "Produce" : "Consume"}</Dialog.Title>
                        <Dialog.Description>La selección se conserva al cambiar de página. Confirma para aplicarla al formulario del nodo.</Dialog.Description>
                    </Dialog.Header>
                    <Dialog.CloseTrigger asChild><CloseButton size="sm" aria-label="Cerrar selector de semiterminados" /></Dialog.CloseTrigger>
                    <Dialog.Body>
                        <Stack gap={4}>
                            <Box as="form" onSubmit={(event) => { event.preventDefault(); applySearch(); }}>
                                <Flex gap={3} wrap="wrap" align="end">
                                    <Field.Root flex="1" minW="180px">
                                        <Field.Label htmlFor={`${fieldId}-mode`}>Buscar por</Field.Label>
                                        <NativeSelect.Root><NativeSelect.Field id={`${fieldId}-mode`} value={searchMode} onChange={event => setSearchMode(event.target.value as SemiterminadoSearchMode)}>
                                            <option value="CODE_EXACT">Código exacto</option><option value="CODE_CONTAINS">Código contiene</option><option value="NAME_CONTAINS">Nombre contiene</option>
                                        </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root>
                                    </Field.Root>
                                    {rol === "PRODUCE" && <Field.Root flex="1" minW="180px">
                                        <Field.Label htmlFor={`${fieldId}-type`}>Tipo de fabricación</Field.Label>
                                        <NativeSelect.Root><NativeSelect.Field id={`${fieldId}-type`} value={fabricacionFilter} onChange={event => setFabricacionFilter(event.target.value as SemiterminadoFabricacionFilter)}>
                                            <option value="ALL">Todos</option><option value="WITH_OF">Con OF propia</option><option value="INTEGRATED">Etapa integrada</option>
                                        </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root>
                                    </Field.Root>}
                                    <Field.Root flex="2" minW="200px"><Field.Label htmlFor={`${fieldId}-search`}>Código o nombre</Field.Label>
                                        <Input id={`${fieldId}-search`} ref={searchRef} value={search} maxLength={200} onChange={event => setSearch(event.target.value)} />
                                    </Field.Root>
                                    <Button type="submit" variant="outline" loading={loading}><LuSearch aria-hidden="true" />Buscar</Button>
                                </Flex>
                            </Box>
                            {rol === "CONSUME" && <Text fontSize="sm" color="fg.muted">Solo semiterminados físicos con OF propia que requieren las recetas de esta categoría.</Text>}
                            <Text fontSize="sm" role="status" aria-live="polite">{selection.size} seleccionado(s){page ? ` · ${page.totalElements} coincidencia(s)` : ""}</Text>
                            {loading ? <Flex justify="center" gap={2} py={8} role="status"><Spinner size="sm" /><Text>Consultando catálogo…</Text></Flex> : error ? <Alert.Root status="error"><Alert.Indicator /><Alert.Content><Text>{error}</Text><Button mt={2} size="sm" variant="outline" onClick={() => setQuery(previous => ({ ...previous, attempt: previous.attempt + 1 }))}>Reintentar</Button></Alert.Content></Alert.Root> : <Stack gap={0} borderWidth="1px" borderRadius="md">
                                {page?.content.map(item => {
                                    const checked = selection.has(item.productoId);
                                    const disabled = blocked.has(item.productoId) && !checked;
                                    return <Checkbox.Root key={item.productoId} checked={checked} disabled={disabled} p={3} gap={3} borderBottomWidth="1px" alignItems="start" onCheckedChange={({ checked: next }) => setSelection(previous => {
                                        const updated = new Set(previous);
                                        if (next === true && !blocked.has(item.productoId)) updated.add(item.productoId);
                                        else updated.delete(item.productoId);
                                        return updated;
                                    })}>
                                        <Checkbox.HiddenInput /><Checkbox.Control mt={1}><Checkbox.Indicator /></Checkbox.Control>
                                        <Checkbox.Label flex="1"><Text fontWeight="medium">{item.nombre}</Text><Text fontSize="sm" color="fg.muted">{item.productoId} · {item.unidadMedida}</Text>
                                            <Badge mt={1} variant="subtle">{item.requiereOrdenFabricacion ? "Con OF propia" : "Etapa integrada"}</Badge>
                                            {disabled && <Text fontSize="xs" color="fg.muted">{disabledReasons[item.productoId]}</Text>}
                                        </Checkbox.Label>
                                    </Checkbox.Root>;
                                })}
                                {page?.content.length === 0 && <Text p={4} color="fg.muted">No se encontraron semiterminados con estos filtros.</Text>}
                            </Stack>}
                            {page && page.totalPages > 1 && <Flex align="center" justify="space-between" gap={3} wrap="wrap">
                                <Button variant="outline" size="sm" disabled={query.page === 0} onClick={() => setQuery(previous => ({ ...previous, page: previous.page - 1 }))}>Anterior</Button>
                                <Text fontSize="sm">Página {query.page + 1} de {page.totalPages}</Text>
                                <Button variant="outline" size="sm" disabled={query.page + 1 >= page.totalPages} onClick={() => setQuery(previous => ({ ...previous, page: previous.page + 1 }))}>Siguiente</Button>
                            </Flex>}
                        </Stack>
                    </Dialog.Body>
                    <Dialog.Footer flexWrap="wrap"><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button colorPalette="purple" onClick={() => onConfirm([...selection].sort(), Object.values(known))}>Confirmar selección ({selection.size})</Button></Dialog.Footer>
                </Dialog.Content>
            </Dialog.Positioner>
        </Portal>
    </Dialog.Root>;
}
