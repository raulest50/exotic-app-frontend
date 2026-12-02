import { useEffect, useState } from "react";
import { Badge, Box, Button, Flex, IconButton, SimpleGrid, Spinner, Text, VStack } from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { listarSemanasMpsOf, type MpsOfSemana } from "./mpsFabricacionApi";
import { addLocalDays, apiError, formatSemanaMpsDisplayDate, getCurrentIsoWeekMonday, isoWeek } from "./mpsFabricacion.utils";

export default function SemanaMpsFabricacionCarouselPicker({ value, onChange, isDisabled = false, operativo = false }: {
    value: string; onChange: (semana: MpsOfSemana) => void; isDisabled?: boolean; operativo?: boolean;
}) {
    const [focused, setFocused] = useState(value);
    const [weeks, setWeeks] = useState<MpsOfSemana[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);
    const reducedMotion = useReducedMotion();
    useEffect(() => setFocused(value), [value]);
    useEffect(() => {
        const controller = new AbortController();
        const years = [...new Set([-7, 0, 7].map(offset => isoWeek(addLocalDays(focused, offset)).year))];
        setLoading(true); setError(""); setWeeks([]);
        Promise.all(years.map(year => listarSemanasMpsOf(year, operativo, controller.signal)))
            .then(result => { if (!controller.signal.aborted) setWeeks(result.flat()); })
            .catch(err => { if (!controller.signal.aborted) setError(apiError(err)); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [focused, operativo, retry]);
    return <VStack align="stretch" gap={4}>
        <Flex align="center" gap={3}>
            <IconButton aria-label="Semana anterior" variant="outline" colorPalette="teal" disabled={isDisabled} onClick={() => setFocused(addLocalDays(focused, -7))}><LuChevronLeft /></IconButton>
            <Box flex="1" minW={0} overflow="hidden" py={3}>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div key={focused} initial={{ opacity: reducedMotion ? 1 : 0 }} animate={{ opacity: 1 }} exit={{ opacity: reducedMotion ? 1 : 0 }} transition={{ duration: reducedMotion ? 0 : 0.12 }}>
                        <SimpleGrid columns={{ base: 1, md: 3 }} gap={3}>
                            {[-7, 0, 7].map(offset => {
                                const start = addLocalDays(focused, offset);
                                const week = weeks.find(item => item.startDate === start);
                                const selected = start === value;
                                return <Box key={start} asChild textAlign="left" p={4} minH="176px" borderWidth="1px" rounded="md"
                                    borderColor={selected ? "teal.500" : offset === 0 ? "blue.300" : "border"}
                                    bg={selected ? "teal.subtle" : offset === 0 ? "blue.subtle" : "bg.panel"} boxShadow={selected ? "md" : "sm"}>
                                    <button type="button" disabled={isDisabled || !week || loading} onClick={() => { if (week) { setFocused(start); onChange(week); } }} aria-pressed={selected}>
                                        <VStack align="stretch" gap={3}>
                                            <Text fontSize="lg" fontWeight="bold">{week?.codigo ?? `Semana ${start}`}</Text>
                                            <Text fontSize="xs" color="fg.muted">{formatSemanaMpsDisplayDate(start)} a {formatSemanaMpsDisplayDate(week?.endDate ?? addLocalDays(start, 5))}</Text>
                                            <Flex gap={2} wrap="wrap"><Badge colorPalette={week?.estado === "APROBADO" ? "green" : week?.estado === "BORRADOR" ? "yellow" : "gray"}>{loading ? "Cargando" : !week ? "No disponible" : week.fechaGeneracionOfs ? "OF emitidas" : week.estado ?? "Sin MPS"}</Badge>
                                                {start === getCurrentIsoWeekMonday() && <Badge colorPalette="purple">Semana actual</Badge>}{selected && <Badge colorPalette="teal">Seleccionada</Badge>}</Flex>
                                            <Text fontSize="sm">Lunes: {formatSemanaMpsDisplayDate(start)}</Text>
                                            <Text fontSize="sm">Sábado: {formatSemanaMpsDisplayDate(week?.endDate ?? addLocalDays(start, 5))}</Text>
                                            <Text fontSize="xs" color="fg.muted">{week?.mpsId ? `MPS OF #${week.mpsId}` : "Sin MPS OF guardado"}</Text>
                                        </VStack>
                                    </button>
                                </Box>;
                            })}
                        </SimpleGrid>
                    </motion.div>
                </AnimatePresence>
            </Box>
            <IconButton aria-label="Semana posterior" variant="outline" colorPalette="teal" disabled={isDisabled} onClick={() => setFocused(addLocalDays(focused, 7))}><LuChevronRight /></IconButton>
        </Flex>
        {loading && <Flex gap={2} justify="center"><Spinner size="sm" /><Text>Cargando semanas OF…</Text></Flex>}
        {error && <Flex gap={3} align="center"><Text role="alert" color="red.fg">{error}</Text><Button size="sm" onClick={() => setRetry(value => value + 1)}>Reintentar</Button></Flex>}
    </VStack>;
}
