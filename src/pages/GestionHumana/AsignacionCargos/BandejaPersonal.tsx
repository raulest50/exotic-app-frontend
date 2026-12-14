import { useId, useState } from "react";
import { Badge, Box, Button, Flex, IconButton, Stack, Text } from "@chakra-ui/react";
import { LuChevronDown, LuChevronUp, LuLayers, LuX } from "react-icons/lu";
import { nombreTrabajador, type TrabajadorAsignacion } from "./types";

interface Props {
    trabajadores: TrabajadorAsignacion[];
    fueraDeVista: number;
    busy: boolean;
    onRemove: (id: number) => void;
    onClear: () => void;
    onAsignar: () => void;
    onRetirar: () => void;
}

export default function BandejaPersonal({ trabajadores, fueraDeVista, busy, onRemove, onClear, onAsignar, onRetirar }: Props) {
    const [open, setOpen] = useState(false);
    const bodyId = useId();
    if (trabajadores.length === 0) return null;

    return <Box position="sticky" bottom={{ base: "12rem", md: 6 }} alignSelf="start" zIndex="docked" w={{ base: "full", md: "390px" }} maxW="full" pt={3}>
        <Box as="aside" aria-label="Bandeja de personal seleccionado" bg="bg.panel" borderWidth="1px" rounded="xl" shadow="lg" overflow="hidden">
            <Button variant="ghost" w="full" h="auto" py={4} px={4} justifyContent="start" borderRadius={0} aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((value) => !value)}>
                <LuLayers aria-hidden="true" />
                <Stack gap={0} align="start" flex="1" minW={0}>
                    <Text fontWeight="semibold">Bandeja de personal</Text>
                    <Text fontSize="xs" color="fg.muted">{trabajadores.length} {trabajadores.length === 1 ? "seleccionado" : "seleccionados"}{fueraDeVista > 0 ? ` · ${fueraDeVista} fuera de esta vista` : ""}</Text>
                </Stack>
                <Badge colorPalette="blue" borderRadius="full" px={2}>{trabajadores.length}</Badge>
                {open ? <LuChevronDown aria-hidden="true" /> : <LuChevronUp aria-hidden="true" />}
            </Button>
            <Box id={bodyId} hidden={!open} borderTopWidth="1px">
                <Stack as="ul" listStyleType="none" m={0} px={4} py={1} gap={0} maxH="min(35vh, 320px)" overflowY="auto">
                    {trabajadores.map((trabajador) => <Flex as="li" key={trabajador.empleadoId} gap={3} py={3} borderBottomWidth="1px" _last={{ borderBottomWidth: 0 }} align="center">
                        <Box flex="1" minW={0}><Text fontWeight="medium" overflowWrap="anywhere">{nombreTrabajador(trabajador)}</Text><Text fontSize="xs" color="fg.muted">{trabajador.cargoActualTitulo || "Sin cargo asignado"}</Text></Box>
                        <IconButton aria-label={`Quitar a ${nombreTrabajador(trabajador)} de la bandeja`} variant="ghost" size="sm" disabled={busy} onClick={() => onRemove(trabajador.empleadoId)}><LuX /></IconButton>
                    </Flex>)}
                </Stack>
                <Stack gap={3} borderTopWidth="1px" p={4}>
                    <Flex justify="space-between" align="center" gap={2}><Text fontSize="xs" color="fg.muted">Añadir a la bandeja conserva el cargo actual.</Text><Button size="xs" variant="ghost" disabled={busy} onClick={onClear}>Vaciar</Button></Flex>
                    <Button colorPalette="blue" disabled={busy} loading={busy} onClick={onAsignar}>Asignar o cambiar cargo</Button>
                    <Button variant="outline" disabled={busy || !trabajadores.some((item) => item.cargoActualId)} onClick={onRetirar}>Retirar asignaciones vigentes</Button>
                </Stack>
            </Box>
        </Box>
    </Box>;
}
