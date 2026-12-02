import { Badge, Box, Flex, Heading, Text, VStack } from "@chakra-ui/react";
import type { MpsOfItem, MpsOfPrograma } from "./mpsFabricacionApi";
import MpsFabricacionWeekView from "./MpsFabricacionWeekView";
import { activeLots, buildSemanaMpsCodigo, formatQuantity, totalsByUnit } from "./mpsFabricacion.utils";

export default function MpsFabricacionReadonlyReviewPanel({ programa, onOpenOrders }: { programa: MpsOfPrograma; onOpenOrders: (item: MpsOfItem) => void }) {
    const items = (programa.items ?? []).filter(item => item.estado === "ACTIVO");
    const lots = activeLots(programa);
    return <VStack align="stretch" gap={4}>
        <Box p={4} bg="bg.panel" rounded="md" borderWidth="1px" boxShadow="sm">
            <Heading size="md">Revisión MPS OF · {buildSemanaMpsCodigo(programa.weekStartDate)}</Heading>
            <Flex gap={3} wrap="wrap" mt={3}><Badge>MPS OF #{programa.id}</Badge><Badge colorPalette="teal">{programa.estado}</Badge><Badge>Revisión {programa.revisionNumero}</Badge><Badge>{items.length} semiterminados/día</Badge><Badge>{lots.length} lotes</Badge><Badge colorPalette="green">{lots.filter(lote => lote.ordenFabricacionId != null).length} OF emitidas</Badge>{totalsByUnit(items).map(([unit, value]) => <Badge key={unit} colorPalette="purple">{formatQuantity(value)} {unit}</Badge>)}</Flex>
            <Text fontSize="sm" color="fg.muted" mt={3}>Actualizado por {programa.actualizadoPor ?? "—"} · {programa.actualizadoEn ?? "—"}</Text>
            {programa.fechaAprobacion && <Text fontSize="sm" color="fg.muted">Aprobado por {programa.aprobadoPorUsername} · {programa.fechaAprobacion}</Text>}
            {programa.fechaGeneracionOfs && <Text fontSize="sm" color="fg.muted">OF emitidas por {programa.generadoPorUsername} · {programa.fechaGeneracionOfs}</Text>}
        </Box>
        <MpsFabricacionWeekView week={programa.weekStartDate} items={items.map(item => ({ ...item, key: `item-${item.id}` }))} onOpenOrders={draft => { const item = items.find(candidate => candidate.id === draft.id); if (item) onOpenOrders(item); }} />
        {!items.length && <Text color="fg.muted">No hay lotes activos en este programa.</Text>}
    </VStack>;
}
