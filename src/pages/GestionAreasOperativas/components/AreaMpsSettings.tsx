import { Box, Field, NativeSelect, SimpleGrid, Switch, Text, VStack } from "@chakra-ui/react";
import { useId } from "react";
import {
    ALCANCE_MPS_LABELS, VISIBILIDAD_MPS_LABELS,
    type AlcanceMps, type VisibilidadMps,
} from "../../../api/mpsAreaConfig";

interface Props {
    visibilidad: VisibilidadMps;
    alcance: AlcanceMps;
    requiereEquipoLoteOf?: boolean;
    readOnly?: boolean;
    disabled?: boolean;
    onVisibilidadChange?: (value: VisibilidadMps) => void;
    onAlcanceChange?: (value: AlcanceMps) => void;
    onRequiereEquipoLoteOfChange?: (value: boolean) => void;
}

export default function AreaMpsSettings({ visibilidad, alcance, requiereEquipoLoteOf = false, readOnly, disabled, onVisibilidadChange, onAlcanceChange, onRequiereEquipoLoteOfChange }: Props) {
    const id = useId();
    return (
        <VStack align="stretch" gap={5}>
            <Box>
                <Text fontWeight="semibold" mb={3}>Identificación del lote OF</Text>
                <Text mb={3} fontSize="sm" color="fg.muted">La participación de nuevas OP se configura por nodo y versión en Parámetros y rutas.</Text>
                <Field.Root disabled={disabled}>
                    <Field.Label htmlFor={`${id}-equipo-of`}>Equipo para lote OF</Field.Label>
                    {readOnly ? <Text>{requiereEquipoLoteOf ? "Obligatorio" : "Opcional"}</Text> : (
                        <Switch.Root checked={requiereEquipoLoteOf} disabled={disabled}
                            onCheckedChange={({ checked }) => onRequiereEquipoLoteOfChange?.(checked)}>
                            <Switch.HiddenInput id={`${id}-equipo-of`} />
                            <Switch.Control><Switch.Thumb /></Switch.Control>
                            <Switch.Label>Exigir equipo al completar la operación de salida de una OF</Switch.Label>
                        </Switch.Root>
                    )}
                    <Field.HelperText>Aplica a nuevas OF, únicamente en la salida del proceso. Las OF existentes conservan su configuración y las OP no solicitan equipo.</Field.HelperText>
                </Field.Root>
            </Box>
            <VStack align="stretch" gap={3} borderTopWidth="1px" borderColor="app.border" pt={4}>
                <Text fontWeight="semibold">Consulta de MPS</Text>
                <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                    <Field.Root disabled={disabled}>
                        <Field.Label htmlFor={`${id}-visibilidad`}>MPS visibles</Field.Label>
                        {readOnly ? <Text>{VISIBILIDAD_MPS_LABELS[visibilidad]}</Text> : (
                            <NativeSelect.Root>
                                <NativeSelect.Field id={`${id}-visibilidad`} value={visibilidad}
                                    onChange={e => onVisibilidadChange?.(e.target.value as VisibilidadMps)}>
                                    {Object.entries(VISIBILIDAD_MPS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </NativeSelect.Field>
                                <NativeSelect.Indicator />
                            </NativeSelect.Root>
                        )}
                    </Field.Root>
                    <Field.Root disabled={disabled}>
                        <Field.Label htmlFor={`${id}-alcance`}>Productos visibles</Field.Label>
                        {readOnly ? <Text>{ALCANCE_MPS_LABELS[alcance]}</Text> : (
                            <NativeSelect.Root>
                                <NativeSelect.Field id={`${id}-alcance`} value={alcance}
                                    onChange={e => onAlcanceChange?.(e.target.value as AlcanceMps)}>
                                    {Object.entries(ALCANCE_MPS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </NativeSelect.Field>
                                <NativeSelect.Indicator />
                            </NativeSelect.Root>
                        )}
                    </Field.Root>
                </SimpleGrid>
                <Text fontSize="sm" color="app.textSubtle">Define la planificación que consulta el área. Las tareas asignadas y los permisos para ejecutarlas se conservan.</Text>
            </VStack>
        </VStack>
    );
}
