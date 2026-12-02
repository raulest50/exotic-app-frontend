import { type ReactNode } from "react";
import { Badge, Box, Button, Flex, IconButton, Input, NativeSelect, SimpleGrid, Text, Textarea, VStack, Field } from "@chakra-ui/react";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { LuGripVertical, LuPlus, LuTrash2 } from "react-icons/lu";
import type { MpsOfDraftItem } from "./useMpsFabricacionProgramacion";
import { addLocalDays, DIAS_ENTREGA_OF, formatQuantity, formatSemanaMpsDisplayDate } from "./mpsFabricacion.utils";

function DayColumn({ date, disabled, children }: { date: string; disabled: boolean; children: ReactNode }) {
    const { setNodeRef, isOver } = useDroppable({ id: date, disabled });
    return <Box ref={setNodeRef} p={3} rounded="md" borderWidth="1px" borderColor={isOver ? "teal.300" : "border"} bg={isOver ? "teal.subtle" : disabled ? "bg.subtle" : "bg.panel"} minH="230px" minW={0}>{children}</Box>;
}
function EntryCard({ item, disabled, children }: { item: MpsOfDraftItem; disabled: boolean; children: (handle: ReactNode) => ReactNode }) {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.key, disabled });
    return <Box ref={setNodeRef} borderWidth="1px" rounded="md" p={3} bg="bg.panel" boxShadow="sm" opacity={isDragging ? 0.45 : 1}
        style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, position: "relative", zIndex: 2 } : undefined}>
        {children(<IconButton size="xs" variant="ghost" aria-label={`Arrastrar ${item.semiTerminadoId} a otro día de entrega`} disabled={disabled} {...listeners} {...attributes}><LuGripVertical /></IconButton>)}
    </Box>;
}

export default function MpsFabricacionWeekView({ week, items, canEdit = false, approved = false, busy = false, editableFrom = "", onAdd, onUpdate, onRemove, onOpenOrders }: {
    week: string; items: MpsOfDraftItem[]; canEdit?: boolean; approved?: boolean; busy?: boolean; editableFrom?: string;
    onAdd?: (date: string) => void; onUpdate?: (key: string, changes: Partial<Pick<MpsOfDraftItem, "numeroLotes" | "fechaEntrega" | "observaciones">>) => void;
    onRemove?: (key: string) => void; onOpenOrders?: (item: MpsOfDraftItem) => void;
}) {
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
    const move = (event: DragEndEvent) => { if (event.over && onUpdate) onUpdate(String(event.active.id), { fechaEntrega: String(event.over.id) }); };
    return <DndContext sensors={sensors} onDragEnd={move}>
        <SimpleGrid columns={[1, 1, 2, 3, 6]} gap={3}>
            {DIAS_ENTREGA_OF.map((day, index) => {
                const date = addLocalDays(week, index);
                const locked = !approved && date < editableFrom;
                return <DayColumn key={date} date={date} disabled={!canEdit || busy || locked}>
                    <Flex align="start" justify="space-between" gap={2} mb={3}><Box><Flex gap={2} wrap="wrap"><Text fontWeight="bold">Entrega {day}</Text>{locked && <Badge>Bloqueado</Badge>}</Flex><Text fontSize="sm" color="fg.muted">{formatSemanaMpsDisplayDate(date)}</Text></Box>
                        {onAdd && <IconButton size="sm" colorPalette="teal" aria-label={`Agregar semiterminado ${day}`} title="Agregar semiterminado" disabled={!canEdit || busy || locked} onClick={() => onAdd(date)}><LuPlus /></IconButton>}
                    </Flex>
                    <VStack align="stretch" gap={3}>{items.filter(item => item.fechaEntrega === date).map(item => {
                        const editable = canEdit && !busy && !locked;
                        const emitted = item.lotes.filter(lote => lote.estado === "ACTIVO" && lote.ordenFabricacionId != null).length;
                        return <EntryCard key={item.key} item={item} disabled={!editable || !item.puedeMover}>{handle => <>
                            <Flex justify="space-between" align="start" gap={1}><Box minW={0}><Text fontWeight="bold" fontSize="sm" overflowWrap="anywhere">{item.semiTerminadoNombre}</Text><Text fontSize="xs" color="fg.muted">{item.semiTerminadoId}</Text></Box>{onUpdate && handle}</Flex>
                            <Flex gap={1} wrap="wrap" mt={2}><Badge colorPalette="blue">Lote {formatQuantity(item.loteSizeAplicado)} {item.unidadMedida}</Badge><Badge colorPalette="cyan">{item.tiempoDiasFabricacionAplicado} días</Badge></Flex>
                            {onUpdate ? <Field.Root mt={3}><Field.Label fontSize="xs" htmlFor={`of-lotes-${item.key}`}>Número de lotes</Field.Label><Flex gap={1} w="full">
                                <Button size="xs" variant="outline" aria-label={`Restar lote ${item.semiTerminadoId}`} disabled={!editable || item.numeroLotes <= Math.max(1, item.minimoLotes)} onClick={() => onUpdate(item.key, { numeroLotes: item.numeroLotes - 1 })}>−</Button>
                                <Input id={`of-lotes-${item.key}`} size="xs" aria-label={`Número de lotes ${item.semiTerminadoId}`} type="number" min={Math.max(1, item.minimoLotes)} max="1000" step="1" value={Number.isFinite(item.numeroLotes) ? item.numeroLotes : ""} disabled={!editable} onChange={event => onUpdate(item.key, { numeroLotes: event.target.value === "" ? 0 : Number(event.target.value) })} />
                                <Button size="xs" variant="outline" aria-label={`Agregar lote ${item.semiTerminadoId}`} disabled={!editable || item.numeroLotes >= 1000} onClick={() => onUpdate(item.key, { numeroLotes: item.numeroLotes + 1 })}>+</Button>
                            </Flex></Field.Root> : <Text mt={2} fontSize="sm">{item.numeroLotes} lotes</Text>}
                            <Text mt={2} fontWeight="semibold" fontSize="sm">Total: {Number.isInteger(item.numeroLotes) && item.numeroLotes > 0 ? formatQuantity(item.cantidadTotal) : "—"} {item.unidadMedida}</Text>
                            <Text fontSize="xs" color="fg.muted">Lanzamiento: {formatSemanaMpsDisplayDate(item.fechaInicio)}</Text>
                            {onUpdate ? <>
                                <Field.Root mt={2}><Field.Label htmlFor={`of-observation-${item.key}`} fontSize="xs">Observación</Field.Label><Textarea id={`of-observation-${item.key}`} rows={2} size="xs" maxLength={2000} value={item.observaciones ?? ""} disabled={!editable || !item.puedeEditarObservaciones} onChange={event => onUpdate(item.key, { observaciones: event.target.value })} /></Field.Root>
                                <Field.Root mt={2}><Field.Label htmlFor={`of-delivery-${item.key}`} fontSize="xs">Mover entrega</Field.Label><NativeSelect.Root size="xs" disabled={!editable || !item.puedeMover}><NativeSelect.Field id={`of-delivery-${item.key}`} aria-label={`Día de entrega ${item.semiTerminadoId}`} value={item.fechaEntrega} onChange={event => onUpdate(item.key, { fechaEntrega: event.target.value })}>{DIAS_ENTREGA_OF.map((label, i) => <option key={label} value={addLocalDays(week, i)} disabled={!approved && addLocalDays(week, i) < editableFrom}>{label}</option>)}</NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
                            </> : item.observaciones && <Text fontSize="sm" whiteSpace="pre-wrap" mt={2}>{item.observaciones}</Text>}
                            {item.motivoBloqueo && <Text fontSize="xs" color="fg.muted" mt={2}>{item.motivoBloqueo}</Text>}
                            <Flex gap={2} wrap="wrap" mt={3}>{emitted > 0 && onOpenOrders && <Button size="xs" variant="outline" onClick={() => onOpenOrders(item)}>Ver OF ({emitted})</Button>}{onRemove && <IconButton size="xs" variant="ghost" colorPalette="red" aria-label={`Quitar ${item.semiTerminadoId}`} disabled={!editable || !item.cancelable} onClick={() => onRemove(item.key)}><LuTrash2 /></IconButton>}</Flex>
                        </>}</EntryCard>;
                    })}</VStack>
                    {!items.some(item => item.fechaEntrega === date) && <Text fontSize="sm" color="fg.muted">Sin semiterminados programados.</Text>}
                </DayColumn>;
            })}
        </SimpleGrid>
    </DndContext>;
}
