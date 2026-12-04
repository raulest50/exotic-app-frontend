import { Badge, Box, Button, Flex, Text, Icon, VStack, Checkbox } from "@chakra-ui/react";
import { Handle, Position, NodeProps, useReactFlow } from "@xyflow/react";
import { MdLocationOn } from "react-icons/md";
import { RouteControlBadge, RouteFinalControls } from "@/features/controles/RouteControlIndicators";
import type { RouteControlNodeIndicators } from "@/features/controles/routeControlSummary";
import type { RutaProcesoNodeData } from "./types";

const handleStyle = {
    width: "1.5em",
    height: "1.5em",
};

export default function AreaOperativaNode(props: NodeProps) {
    const data = props.data as RutaProcesoNodeData & RouteControlNodeIndicators;
    const { setNodes } = useReactFlow();

    const hasLeftHandle = data.hasLeftHandle !== false;
    const hasRightHandle = data.hasRightHandle !== false;
    const editingDisabled = data.editingDisabled === true;
    const duracionEstimadaMinutos = typeof data.duracionEstimadaMinutos === "number"
        ? Math.max(0, data.duracionEstimadaMinutos)
        : 0;
    const requiereJornadaLaboral = data.requiereJornadaLaboral !== false;

    const handleLeftHandleChange = (checked: boolean) => {
        if (editingDisabled) return;
        setNodes((nodes) =>
            nodes.map((node) =>
                node.id === props.id
                    ? { ...node, data: { ...node.data, hasLeftHandle: checked } }
                    : node
            )
        );
    };

    const handleRightHandleChange = (checked: boolean) => {
        if (editingDisabled) return;
        setNodes((nodes) =>
            nodes.map((node) =>
                node.id === props.id
                    ? { ...node, data: { ...node.data, hasRightHandle: checked } }
                    : node
            )
        );
    };

    return (
        <Box>
            <Box position="relative">
                {/* Left checkbox - only visible when selected */}
                {props.selected && (
                    <Box
                        position="absolute"
                        left="-2.5em"
                        top="50%"
                        transform="translateY(-50%)"
                        zIndex={10}
                    >
                        <Checkbox.Root
                            checked={hasLeftHandle}
                            onCheckedChange={({ checked }) => handleLeftHandleChange(checked === true)}
                            colorPalette="purple"
                            size="lg"
                            disabled={editingDisabled}
                            aria-label="Mostrar conector izquierdo"
                            title="Handle izquierdo"><Checkbox.HiddenInput /><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control></Checkbox.Root>
                    </Box>
                )}

                {/* Right checkbox - only visible when selected */}
                {props.selected && (
                    <Box
                        position="absolute"
                        right="-2.5em"
                        top="50%"
                        transform="translateY(-50%)"
                        zIndex={10}
                    >
                        <Checkbox.Root
                            checked={hasRightHandle}
                            onCheckedChange={({ checked }) => handleRightHandleChange(checked === true)}
                            colorPalette="purple"
                            size="lg"
                            disabled={editingDisabled}
                            aria-label="Mostrar conector derecho"
                            title="Handle derecho"><Checkbox.HiddenInput /><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control></Checkbox.Root>
                    </Box>
                )}

                <Box
                    border={"2px solid"}
                    borderColor={"purple.solid"}
                    borderRadius={"md"}
                    boxShadow={props.selected ? "0 0 10px gold" : "md"}
                    transition="box-shadow 0.1s ease"
                    _hover={props.selected ? { boxShadow: "0 0 10px gold" } : { boxShadow: "0 0 10px purple" }}
                    w={"14em"}
                    bg={"bg.panel"}
                >
                    <Flex direction={"column"} align={"center"}>
                        <Box w={"full"} p={"0.5em"} bgColor={"purple.solid"} borderTopRadius={"md"}>
                            <Text fontWeight={"bold"} color={"purple.contrast"} fontSize={"sm"}>
                                Area Operativa
                            </Text>
                        </Box>

                        <VStack p={"0.5em"} gap={2} w={"full"}>
                            <RouteControlBadge controls={data.processControls} ambito="PROCESO" />
                            <Icon w="3em" h="3em" color="purple.500" asChild><MdLocationOn /></Icon>
                            <Text fontWeight={"bold"} fontSize={"md"} textAlign={"center"}>
                                {String(data.label || "Sin asignar")}
                            </Text>
                            {data.procesoProduccionNombre ? (
                                <Text fontSize="xs" color="fg.muted" textAlign="center" lineClamp={2}>
                                    Proceso: {String(data.procesoProduccionNombre)}
                                </Text>
                            ) : null}
                            <Flex gap={2} justify="center" wrap="wrap">
                                <Badge colorPalette="purple">{duracionEstimadaMinutos} min</Badge>
                                {(data.semiterminadoProducidoIds?.length ?? 0) > 0 && <Badge colorPalette="green">Produce {data.semiterminadoProducidoIds!.length} semiterminado(s)</Badge>}
                                {(data.semiterminadoIds?.length ?? 0) > 0 && <Badge colorPalette="blue">Consume {data.semiterminadoIds!.length} semiterminado(s)</Badge>}
                                <Badge colorPalette={requiereJornadaLaboral ? "green" : "orange"}>
                                    {requiereJornadaLaboral ? "Jornada" : "Continuo"}
                                </Badge>
                                {data.procesoProduccionId ? (
                                    <Badge colorPalette={data.poeVigenteDisponible ? "green" : "orange"}>
                                        {data.poeVigenteDisponible
                                            ? `POE v${String(data.poeVigenteVersion)}`
                                            : "Sin POE"}
                                    </Badge>
                                ) : null}
                            </Flex>
                            {typeof data.onOpenParameters === "function" && <Button size="xs" variant="outline" className="nodrag nopan" onPointerDown={event => event.stopPropagation()} onClick={event => {
                                event.stopPropagation();
                                if (typeof data.onOpenParameters === "function") data.onOpenParameters();
                            }}>Parámetros del nodo</Button>}
                        </VStack>

                        {hasLeftHandle && (
                            <Handle
                                type={"target"}
                                position={Position.Left}
                                id={"input"}
                                style={handleStyle}
                                isConnectable={!editingDisabled}
                            />
                        )}

                        {hasRightHandle && (
                            <Handle
                                type={"source"}
                                position={Position.Right}
                                id={"output"}
                                style={handleStyle}
                                isConnectable={!editingDisabled}
                            />
                        )}

                        <Box w={"full"} p={"0.3em"} bgColor={"purple.subtle"} borderBottomRadius={"md"}>
                            <Text fontSize={"xs"} color={"purple.fg"} textAlign={"center"}>
                                {data.areaOperativaId ? `ID: ${data.areaOperativaId}` : "Click para asignar"}
                            </Text>
                        </Box>
                    </Flex>
                </Box>
            </Box>
            <RouteFinalControls controls={data.finalQualityControls} />
        </Box>
    );
}
