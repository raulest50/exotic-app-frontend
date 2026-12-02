import { useEffect, useState } from "react";
import { Alert, Badge, Button, CloseButton, Dialog, Heading, Portal, Spinner, Table, Text, VStack } from "@chakra-ui/react";
import type { OrdenFabricacion } from "../OrdenesFabricacion/types";
import { detalleOrdenMpsOf, type MpsOfItem } from "./mpsFabricacionApi";
import { apiError, formatQuantity } from "./mpsFabricacion.utils";

export default function MpsFabricacionItemOrdersModal({ item, onClose, operativo = false }: {
    item: Pick<MpsOfItem, "semiTerminadoNombre" | "semiTerminadoId" | "unidadMedida" | "lotes"> | null; onClose: () => void; operativo?: boolean;
}) {
    const [orderId, setOrderId] = useState<number | null>(null);
    const [detail, setDetail] = useState<OrdenFabricacion | null>(null);
    const [error, setError] = useState("");
    useEffect(() => { setOrderId(null); setDetail(null); setError(""); }, [item]);
    useEffect(() => {
        if (orderId == null) return;
        const controller = new AbortController();
        setDetail(null); setError("");
        detalleOrdenMpsOf(orderId, operativo, controller.signal).then(next => { if (!controller.signal.aborted) setDetail(next); })
            .catch(err => { if (!controller.signal.aborted) setError(apiError(err)); });
        return () => controller.abort();
    }, [orderId, operativo]);
    return <Dialog.Root open={item != null} size="xl" scrollBehavior="inside" onOpenChange={event => { if (!event.open) onClose(); }}>
        <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content maxW="6xl" w="calc(100vw - 2rem)">
            <Dialog.Header><Dialog.Title>OF del ítem MPS · {item?.semiTerminadoNombre}</Dialog.Title></Dialog.Header>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Cerrar órdenes de fabricación" /></Dialog.CloseTrigger>
            <Dialog.Body><VStack align="stretch" gap={4}>
                <Text fontSize="sm">{item?.semiTerminadoId} · {item?.unidadMedida}</Text>
                <Table.ScrollArea><Table.Root size="sm"><Table.Header><Table.Row>{["Ordinal", "Cantidad", "OF", "Lote", "Estado", ""].map(title => <Table.ColumnHeader key={title}>{title}</Table.ColumnHeader>)}</Table.Row></Table.Header>
                    <Table.Body>{item?.lotes.slice().sort((a, b) => a.loteOrdinal - b.loteOrdinal).map(lote => <Table.Row key={lote.id}>
                        <Table.Cell>{lote.loteOrdinal}</Table.Cell><Table.Cell>{formatQuantity(lote.cantidad)} {item.unidadMedida}</Table.Cell><Table.Cell>{lote.ordenFabricacionId ? `OF ${lote.ordenFabricacionId}` : "Pendiente de emisión"}</Table.Cell>
                        <Table.Cell>{lote.lote ?? "—"}{lote.loteProvisional && <Badge colorPalette="orange">Provisional</Badge>}</Table.Cell><Table.Cell>{lote.estado === "CANCELADO" ? "Cancelado" : lote.estadoOrdenFabricacion?.replace(/_/g, " ") ?? "Planificado"}</Table.Cell>
                        <Table.Cell>{lote.ordenFabricacionId != null && <Button size="xs" variant="outline" onClick={() => setOrderId(lote.ordenFabricacionId)}>Ver detalle</Button>}</Table.Cell>
                    </Table.Row>)}</Table.Body>
                </Table.Root></Table.ScrollArea>
                {orderId != null && <><Heading size="sm">Detalle OF {orderId}</Heading>{error ? <Alert.Root status="error"><Alert.Indicator /><Text>{error}</Text></Alert.Root> : !detail ? <Spinner aria-label="Cargando detalle OF" /> : <VStack align="stretch" gap={2}><Text>{detail.semiTerminadoNombre} · {detail.estado.replace(/_/g, " ")}</Text><Text>{detail.cantidadPlanificada} {detail.unidadMedida} · {detail.lote}</Text>{detail.operaciones.map(operation => <Text key={operation.id} fontSize="sm">{operation.areaOperativaNombre} · {operation.procesoNombre} · {operation.estadoDescripcion}</Text>)}</VStack>}</>}
            </VStack></Dialog.Body><Dialog.Footer><Button onClick={onClose}>Cerrar</Button></Dialog.Footer>
        </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>;
}
