import { useState } from "react";
import {
    CloseButton,
    Badge,
    Box,
    Button,
    Flex,
    Text,
    VStack,
    useDisclosure,
    Dialog,
    Portal,
} from "@chakra-ui/react";
import type { MpsOfSemana as SemanaMPSDTO } from "./mpsFabricacionApi";
import SemanaMPSCarouselPicker from "./SemanaMpsFabricacionCarouselPicker";
import {
    addLocalDays,
    buildSemanaMpsCodigo,
    formatSemanaMpsDisplayDate,
} from "./mpsFabricacion.utils";
import { LuCalendar } from 'react-icons/lu';

interface SemanaMpsFabricacionPickerModalProps {
    operativo?: boolean;
    value: string;
    onChange: (semana: SemanaMPSDTO) => void;
    isDisabled?: boolean;
    selectedSemana?: SemanaMPSDTO | null;
    selectedCodigo?: string | null;
    selectedStartDate?: string | null;
    selectedEndDate?: string | null;
    selectedMpsId?: number | null;
    selectedEstado?: SemanaMPSDTO["estado"] | null;
    selectedFechaGeneracionOfs?: string | null;
    buttonLabel?: string;
    buttonHelperText?: string;
    modalTitle?: string;
}

function getEstadoLabel(
    mpsId: number | null | undefined,
    estado: SemanaMPSDTO["estado"] | null | undefined,
    fechaGeneracionOfs: string | null | undefined,
): string {
    if (!mpsId) {
        return "Sin MPS";
    }
    if (fechaGeneracionOfs) {
        return "OF emitidas";
    }
    switch (estado) {
        case "BORRADOR":
            return "Borrador";
        case "APROBADO":
            return "Aprobado";
        case "CERRADO":
            return "Cerrado";
        default:
            return "Con MPS";
    }
}

function getEstadoColor(
    mpsId: number | null | undefined,
    estado: SemanaMPSDTO["estado"] | null | undefined,
    fechaGeneracionOfs: string | null | undefined,
): string {
    if (!mpsId) {
        return "gray";
    }
    if (fechaGeneracionOfs) {
        return "green";
    }
    switch (estado) {
        case "BORRADOR":
            return "yellow";
        case "APROBADO":
            return "green";
        case "CERRADO":
            return "gray";
        default:
            return "blue";
    }
}

export default function SemanaMpsFabricacionPickerModal({
    operativo = false,
    value,
    onChange,
    isDisabled = false,
    selectedSemana = null,
    selectedCodigo,
    selectedStartDate,
    selectedEndDate,
    selectedMpsId,
    selectedEstado,
    selectedFechaGeneracionOfs,
    buttonLabel = "Selector de semana MPS OF",
    buttonHelperText = "Click para cambiar o consultar semana",
    modalTitle = "Seleccionar semana MPS OF",
}: SemanaMpsFabricacionPickerModalProps) {
    const disclosure = useDisclosure();
    const [pendingSemana, setPendingSemana] = useState<SemanaMPSDTO | null>(null);

    const displayStartDate = selectedStartDate ?? selectedSemana?.startDate ?? value;
    const displayEndDate = selectedEndDate ?? selectedSemana?.endDate ?? addLocalDays(displayStartDate, 5);
    const displayCodigo = selectedCodigo ?? selectedSemana?.codigo ?? buildSemanaMpsCodigo(displayStartDate);
    const displayMpsId = selectedMpsId ?? selectedSemana?.mpsId ?? null;
    const displayEstado = selectedEstado ?? selectedSemana?.estado ?? null;
    const displayFechaGeneracionOfs = selectedFechaGeneracionOfs ?? selectedSemana?.fechaGeneracionOfs ?? null;
    const estadoLabel = getEstadoLabel(displayMpsId, displayEstado, displayFechaGeneracionOfs);
    const estadoColor = getEstadoColor(displayMpsId, displayEstado, displayFechaGeneracionOfs);

    const handleOpen = () => {
        setPendingSemana(null);
        disclosure.onOpen();
    };

    const handleClose = () => {
        setPendingSemana(null);
        disclosure.onClose();
    };

    const handleAccept = () => {
        if (!pendingSemana) {
            return;
        }
        onChange(pendingSemana);
        setPendingSemana(null);
        disclosure.onClose();
    };

    return (
        <>
            <Button
                variant="outline"
                onClick={handleOpen}
                disabled={isDisabled}
                h="auto"
                minH="64px"
                py={2}
                px={3}
                justifyContent="flex-start"
                aria-label={`${buttonLabel}. ${buttonHelperText}. Semana ${displayCodigo}, ${estadoLabel}, ${formatSemanaMpsDisplayDate(displayStartDate)} a ${formatSemanaMpsDisplayDate(displayEndDate)}`}><LuCalendar /><VStack align="start" gap={1}>
                    <Text fontSize="xs" color="teal.700" fontWeight="semibold" lineHeight="1">
                        {buttonLabel}
                    </Text>
                    <Text fontSize="xs" color="gray.500" lineHeight="1">
                        {buttonHelperText}
                    </Text>
                    <Flex gap={2} align="center" wrap="wrap">
                        <Text fontWeight="semibold" lineHeight="1.1">{displayCodigo}</Text>
                        <Badge colorPalette={estadoColor}>{estadoLabel}</Badge>
                    </Flex>
                    <Text fontSize="xs" color="gray.600" lineHeight="1.1">
                        {formatSemanaMpsDisplayDate(displayStartDate)} a {formatSemanaMpsDisplayDate(displayEndDate)}
                    </Text>
                </VStack></Button>

            <Dialog.Root open={disclosure.open} size='xl' onOpenChange={e => {
                if (!e.open) {
                    handleClose();
                }
            }}>
                <Portal>

                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                        <Dialog.Content>
                            <Dialog.Header><Dialog.Title>{modalTitle}</Dialog.Title></Dialog.Header>
                            <Dialog.CloseTrigger asChild>
                                <CloseButton aria-label="Cerrar" size="sm" />
                            </Dialog.CloseTrigger>
                            <Dialog.Body pb={6}>
                                <VStack align="stretch" gap={4}>
                                    <Box>
                                        <Text fontSize="sm" color="gray.600">
                                            Seleccione la semana ISO que se usara para consultar o crear el MPS semanal.
                                        </Text>
                                    </Box>
                                    <SemanaMPSCarouselPicker
                                        operativo={operativo}
                                        value={pendingSemana?.startDate ?? value}
                                        onChange={setPendingSemana}
                                        isDisabled={isDisabled}
                                    />
                                </VStack>
                            </Dialog.Body>
                            <Dialog.Footer gap={3}>
                                <Button variant="ghost" onClick={handleClose}>
                                    Cerrar
                                </Button>
                                <Button
                                    colorPalette="teal"
                                    onClick={handleAccept}
                                    disabled={!pendingSemana}
                                >
                                    Aceptar
                                </Button>
                            </Dialog.Footer>
                        </Dialog.Content>
                    </Dialog.Positioner>

                </Portal>
            </Dialog.Root>
        </>
    );
}

