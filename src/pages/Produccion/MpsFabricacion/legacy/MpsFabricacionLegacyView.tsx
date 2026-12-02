import { Alert, Badge, Box, SimpleGrid, Text, VStack } from "@chakra-ui/react";
import type { MpsOfPrograma } from "../mpsFabricacionApi";
import { formatSemanaMpsDisplayDate } from "../mpsFabricacion.utils";

/** Las cantidades y fechas de programas anteriores no se reinterpretan como lotes nominales. */
export default function MpsFabricacionLegacyView({ programa }: { programa: MpsOfPrograma }) {
    return <VStack align="stretch" gap={4}>
        <Alert.Root status="info"><Alert.Indicator /><Alert.Description>Programa anterior por fecha de inicio. Se conservan sus cantidades, fechas y OF originales. Los nuevos programas usan lotes nominales y día de entrega.</Alert.Description></Alert.Root>
        {programa.estado === "BORRADOR" && <Alert.Root status="warning"><Alert.Indicator /><Alert.Description>Este borrador anterior conserva vínculos a OF y no pudo reiniciarse automáticamente. Requiere revisión antes de programar de nuevo.</Alert.Description></Alert.Root>}
        <SimpleGrid columns={{ base: 1, md: 3 }} gap={3}>{programa.propuestas.map(line => <Box key={line.id} borderWidth="1px" rounded="md" bg="bg.panel" p={4}>
            <Text fontWeight="bold">{line.semiTerminadoNombre}</Text><Text fontSize="sm">{line.semiTerminadoId}</Text><Badge mt={2}>{line.estado}</Badge>
            <Text mt={2}>{line.cantidad} {line.unidadMedida}</Text><Text fontSize="sm">Inicio: {formatSemanaMpsDisplayDate(line.fechaInicio)} · {line.fechaInicio.slice(11, 16)}</Text><Text fontSize="sm">Final: {formatSemanaMpsDisplayDate(line.fechaFinal)} · {line.fechaFinal.slice(11, 16)}</Text>
            {line.ordenFabricacionId != null && <Text mt={2}>OF {line.ordenFabricacionId} · {line.lote ?? "Sin lote"}</Text>}
            {line.observaciones && <Text mt={2} fontSize="sm" whiteSpace="pre-wrap">{line.observaciones}</Text>}
        </Box>)}</SimpleGrid>
    </VStack>;
}
