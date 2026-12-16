import { useId, useRef, useState } from "react";
import { Badge, Box, Button, CloseButton, Dialog, Field, Flex, Input, Portal, Stack, Text } from "@chakra-ui/react";
import type { CargoAsignacion } from "./types";

interface Props {
    cargos: CargoAsignacion[];
    seleccionadoId: string;
    onSelect: (cargo: CargoAsignacion) => void;
    onClose: () => void;
    finalFocusEl: () => HTMLElement | null;
}

const normalizar = (texto: string) => texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es");
const porPagina = 10;

export default function CargoPickerDialog({ cargos, seleccionadoId, onSelect, onClose, finalFocusEl }: Props) {
    const id = useId();
    const busquedaRef = useRef<HTMLInputElement>(null);
    const [busqueda, setBusqueda] = useState("");
    const [pagina, setPagina] = useState(0);
    const terminos = normalizar(busqueda).trim().split(/\s+/).filter(Boolean);
    const resultados = cargos.filter((cargo) => {
        const texto = normalizar(`${cargo.tituloCargo} ${cargo.departamento}`);
        return terminos.every((termino) => texto.includes(termino));
    });
    const totalPaginas = Math.max(1, Math.ceil(resultados.length / porPagina));
    const paginaActual = Math.min(pagina, totalPaginas - 1);
    const visibles = resultados.slice(paginaActual * porPagina, (paginaActual + 1) * porPagina);

    return <Dialog.Root open size="lg" scrollBehavior="inside" initialFocusEl={() => busquedaRef.current} finalFocusEl={finalFocusEl} onOpenChange={({ open }) => { if (!open) onClose(); }}>
        <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content>
            <Dialog.Header flexDirection="column" gap={1} pe={12}>
                <Dialog.Title>Buscar cargo</Dialog.Title>
                <Dialog.Description>Elija el cargo destino del organigrama.</Dialog.Description>
            </Dialog.Header>
            <Dialog.Body><Stack gap={4}>
                <Field.Root>
                    <Field.Label htmlFor={`${id}-busqueda`}>Cargo o departamento</Field.Label>
                    <Input ref={busquedaRef} id={`${id}-busqueda`} placeholder="Escriba para buscar" value={busqueda} onChange={(event) => { setBusqueda(event.target.value); setPagina(0); }} />
                </Field.Root>
                <Text role="status" fontSize="sm" color="fg.muted">{resultados.length} {resultados.length === 1 ? "cargo encontrado" : "cargos encontrados"}</Text>
                {visibles.length > 0 ? <Stack as="ul" gap={3} listStyleType="none" p={0} m={0} aria-label="Resultados de cargos">
                    {visibles.map((cargo) => <Box as="li" key={cargo.idCargo} p={3} borderWidth="1px" rounded="md" bg={cargo.idCargo === seleccionadoId ? "bg.subtle" : undefined}>
                        <Flex gap={3} justify="space-between" align="center" flexWrap="wrap">
                            <Box flex="1" minW={0} overflowWrap="anywhere">
                                <Text fontWeight="semibold">{cargo.tituloCargo}</Text>
                                <Text fontSize="sm" color="fg.muted">{cargo.departamento}</Text>
                            </Box>
                            <Button type="button" size="sm" variant={cargo.idCargo === seleccionadoId ? "solid" : "outline"} colorPalette="blue" aria-label={`Elegir ${cargo.tituloCargo} de ${cargo.departamento}`} onClick={() => onSelect(cargo)}>Elegir</Button>
                        </Flex>
                        <Flex gap={2} mt={2} flexWrap="wrap" align="center">
                            {cargo.idCargo === seleccionadoId && <Badge variant="outline">Seleccionado</Badge>}
                            <Text fontSize="xs" color="fg.muted">{cargo.politicaOcupacion === "UNA" ? "Admite una persona" : "Admite varias personas"} · {cargo.ocupantes} {cargo.ocupantes === 1 ? "ocupante actual" : "ocupantes actuales"}</Text>
                        </Flex>
                        {cargo.responsable && <Text fontSize="xs" color="fg.muted" mt={1} overflowWrap="anywhere">Responsable: {cargo.responsable}</Text>}
                    </Box>)}
                </Stack> : <Box p={5} borderWidth="1px" rounded="md"><Text>{cargos.length === 0 ? "No hay cargos disponibles en el organigrama." : "No se encontraron cargos con esa búsqueda."}</Text></Box>}
                {totalPaginas > 1 && <Flex as="nav" aria-label="Paginación de cargos" justify="center" align="center" gap={3} flexWrap="wrap">
                    <Button type="button" size="sm" variant="outline" disabled={paginaActual === 0} onClick={() => setPagina(paginaActual - 1)}>Anterior</Button>
                    <Text fontSize="sm">Página {paginaActual + 1} de {totalPaginas}</Text>
                    <Button type="button" size="sm" variant="outline" disabled={paginaActual === totalPaginas - 1} onClick={() => setPagina(paginaActual + 1)}>Siguiente</Button>
                </Flex>}
            </Stack></Dialog.Body>
            <Dialog.Footer><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button></Dialog.Footer>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Cerrar búsqueda de cargos" size="sm" /></Dialog.CloseTrigger>
        </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>;
}
