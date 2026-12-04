import { describe, expect, test } from "bun:test";
import type { Edge, Node } from "@xyflow/react";
import {
    buildLayoutSignature,
    buildSemanticSignature,
    getRouteSaveAvailability,
    normalizeLayoutCoordinate,
    toFlowNodes,
    validateRuta,
} from "../src/pages/Produccion/ConfParamsCategoria/RutaProcesoCatDesigner/RutaProcesoCatDesignerLogic.ts";
import type { RutaProcesoNodeData } from "../src/pages/Produccion/ConfParamsCategoria/RutaProcesoCatDesigner/types.ts";

function node(id: string, x: number, y: number): Node<RutaProcesoNodeData> {
    return {
        id,
        position: { x, y },
        data: {
            label: `Nodo ${id}`,
            areaOperativaId: Number(id),
            areaOperativaNombre: `Área ${id}`,
            procesoProduccionId: Number(id) + 10,
            procesoProduccionNombre: `Proceso ${id}`,
            poeVigenteDisponible: true,
            poeVigenteVersion: 1,
            hasLeftHandle: true,
            hasRightHandle: true,
            duracionEstimadaMinutos: 15,
            requiereJornadaLaboral: true,
        },
    };
}

const edges: Edge[] = [{ id: "e-1-2", source: "1", target: "2" }];

describe("seguimiento de cambios de la ruta", () => {
    test("asignar semiterminados cambia la versión funcional, sin cambiar la disposición", () => {
        const original = [node("1", 10, 20)];
        const assigned = [{ ...original[0], data: { ...original[0].data, semiterminadoIds: ["S2", "S1"] } }];
        const reordered = [{ ...assigned[0], data: { ...assigned[0].data, semiterminadoIds: ["S1", "S2"] } }];
        expect(buildSemanticSignature(assigned, [])).not.toBe(buildSemanticSignature(original, []));
        expect(buildSemanticSignature(assigned, [])).toBe(buildSemanticSignature(reordered, []));
        expect(buildLayoutSignature(assigned)).toBe(buildLayoutSignature(original));
    });

    test("conserva ambos roles al cargar una versión y admite versiones anteriores sin ellos", () => {
        const base = { id: "1", posicionX: 1, posicionY: 2, areaOperativaId: 1, areaOperativaNombre: "Área", procesoProduccionId: 1, procesoProduccionNombre: "Proceso", poeVigenteDisponible: true, poeVigenteVersion: 1, label: "Área", hasLeftHandle: true, hasRightHandle: true, duracionEstimadaMinutos: 1, requiereJornadaLaboral: true };
        const ruta = { categoriaId: 1, nodes: [{ ...base, semiterminadoIds: ["S1"], semiterminadoProducidoIds: ["S2"] }], edges: [] };
        expect(toFlowNodes(ruta)[0].data.semiterminadoIds).toEqual(["S1"]);
        expect(toFlowNodes(ruta)[0].data.semiterminadoProducidoIds).toEqual(["S2"]);
        expect(toFlowNodes({ ...ruta, nodes: [base] })[0].data.semiterminadoIds).toEqual([]);
        expect(toFlowNodes({ ...ruta, nodes: [base] })[0].data.semiterminadoProducidoIds).toEqual([]);
    });

    test("producidos y esquema de roles cambian la versión funcional sin modificar posiciones", () => {
        const original = [node("1", 10, 20)];
        const produced = [{ ...original[0], data: { ...original[0].data, semiterminadoProducidoIds: ["S2", "S1"] } }];
        const reordered = [{ ...produced[0], data: { ...produced[0].data, semiterminadoProducidoIds: ["S1", "S2"] } }];

        expect(buildSemanticSignature(produced, [], 1)).not.toBe(buildSemanticSignature(original, [], 1));
        expect(buildSemanticSignature(produced, [], 1)).toBe(buildSemanticSignature(reordered, [], 1));
        expect(buildSemanticSignature(original, [], 1)).not.toBe(buildSemanticSignature(original, [], null));
        expect(buildLayoutSignature(produced)).toBe(buildLayoutSignature(original));
    });

    test("un área puede producir B y consumir A pero no producir y consumir el mismo producto", () => {
        const almacen = node("1", 0, 0);
        almacen.data.areaOperativaId = -1;
        almacen.data.procesoProduccionId = null;
        const mixed = node("2", 100, 0);
        mixed.data.semiterminadoIds = ["A"];
        mixed.data.semiterminadoProducidoIds = ["B"];
        const final = node("3", 200, 0);
        final.data.semiterminadoIds = ["B"];
        const connections: Edge[] = [
            { id: "entrada", source: "1", target: "2" },
            { id: "salida", source: "2", target: "3" },
        ];

        expect(validateRuta([almacen, mixed, final], connections).isValid).toBe(true);
        mixed.data.semiterminadoProducidoIds = ["A", "B"];
        expect(validateRuta([almacen, mixed, final], connections).errors)
            .toContain("Un nodo no puede producir y consumir el mismo semiterminado.");
        mixed.data.semiterminadoProducidoIds = ["B"];
        almacen.data.semiterminadoProducidoIds = ["A"];
        expect(validateRuta([almacen, mixed, final], connections).errors)
            .toContain("Almacén General no puede tener semiterminados producidos asignados a la ruta.");
    });

    test("rechaza un semiterminado en varias áreas o en Almacén General", () => {
        const first = node("1", 1, 1);
        const second = node("2", 2, 2);
        first.data.semiterminadoIds = ["S1"];
        second.data.semiterminadoIds = ["S1"];
        expect(validateRuta([first, second], edges).errors).toContain("El semiterminado S1 solo puede asignarse a un área de la ruta.");
        first.data.areaOperativaId = -1;
        expect(validateRuta([first], []).errors).toContain("Almacen General no puede consumir semiterminados asignados a la ruta.");
    });
    test("normaliza coordenadas a dos decimales", () => {
        expect(normalizeLayoutCoordinate(12.345)).toBe(12.35);
        expect(normalizeLayoutCoordinate(-0.004)).toBe(-0);
    });

    test("mover un nodo cambia solo la firma visual", () => {
        const original = [node("1", 10, 20), node("2", 30, 40)];
        const moved = [node("1", 10.005, 20), node("2", 30, 40)];

        expect(buildSemanticSignature(moved, edges)).toBe(buildSemanticSignature(original, edges));
        expect(buildLayoutSignature(moved)).not.toBe(buildLayoutSignature(original));
    });

    test("los datos derivados del servidor no cambian la firma semántica", () => {
        const original = node("1", 10, 20);
        const refreshed = node("1", 10, 20);
        refreshed.data.areaOperativaNombre = "Área renombrada";
        refreshed.data.procesoProduccionNombre = "Proceso renombrado";
        refreshed.data.poeVigenteVersion = 9;

        expect(buildSemanticSignature([refreshed], [])).toBe(buildSemanticSignature([original], []));
    });

    test("los indicadores de control no generan versiones ni cambios de disposición", () => {
        const original = node("1", 10, 20);
        const decorated = {
            ...original,
            data: { ...original.data, processControls: [{ planId: 1 }], finalQualityControls: [{ planId: 2 }] },
        };
        const decoratedEdges = edges.map((edge) => ({
            ...edge, type: "controlRoute", data: { controls: [{ planId: 3 }] },
        }));
        expect(buildSemanticSignature([decorated], decoratedEdges)).toBe(buildSemanticSignature([original], edges));
        expect(buildLayoutSignature([decorated])).toBe(buildLayoutSignature([original]));
    });

    test("los guardados son mutuamente excluyentes", () => {
        expect(getRouteSaveAvailability({
            hasCurrentVersion: true,
            isReadOnly: false,
            isSaving: false,
            isValid: true,
            semanticDirty: false,
            layoutDirty: true,
        })).toEqual({ canSaveNewVersion: false, canSaveLayout: true });

        expect(getRouteSaveAvailability({
            hasCurrentVersion: true,
            isReadOnly: false,
            isSaving: false,
            isValid: true,
            semanticDirty: true,
            layoutDirty: true,
        })).toEqual({ canSaveNewVersion: true, canSaveLayout: false });
    });

    test("proceso, duración, handles y conexiones son cambios semánticos", () => {
        const originalNodes = [node("1", 10, 20), node("2", 30, 40)];
        const originalSignature = buildSemanticSignature(originalNodes, edges);
        const mutations: Node<RutaProcesoNodeData>[][] = [
            originalNodes.map((item, index) => index === 0
                ? { ...item, data: { ...item.data, procesoProduccionId: 99 } }
                : item),
            originalNodes.map((item, index) => index === 0
                ? { ...item, data: { ...item.data, duracionEstimadaMinutos: 30 } }
                : item),
            originalNodes.map((item, index) => index === 0
                ? { ...item, data: { ...item.data, hasRightHandle: false } }
                : item),
        ];

        for (const changedNodes of mutations) {
            expect(buildSemanticSignature(changedNodes, edges)).not.toBe(originalSignature);
            expect(buildLayoutSignature(changedNodes)).toBe(buildLayoutSignature(originalNodes));
        }
        expect(buildSemanticSignature(originalNodes, [
            ...edges,
            { id: "e-2-1", source: "2", target: "1" },
        ])).not.toBe(originalSignature);
    });

    test("un cambio visual combinado con uno funcional habilita solo la nueva versión", () => {
        expect(getRouteSaveAvailability({
            hasCurrentVersion: true,
            isReadOnly: false,
            isSaving: false,
            isValid: true,
            semanticDirty: true,
            layoutDirty: true,
        })).toEqual({ canSaveNewVersion: true, canSaveLayout: false });
    });

    test("selección y estado transitorio de React Flow no generan cambios pendientes", () => {
        const original = node("1", 10, 20);
        const selected: Node<RutaProcesoNodeData> = {
            ...original,
            selected: true,
            dragging: true,
            measured: { width: 200, height: 100 },
        };

        expect(buildSemanticSignature([selected], [])).toBe(buildSemanticSignature([original], []));
        expect(buildLayoutSignature([selected])).toBe(buildLayoutSignature([original]));
    });

    test("una versión histórica nunca permite guardar", () => {
        expect(getRouteSaveAvailability({
            hasCurrentVersion: true,
            isReadOnly: true,
            isSaving: false,
            isValid: true,
            semanticDirty: true,
            layoutDirty: true,
        })).toEqual({ canSaveNewVersion: false, canSaveLayout: false });
    });

    test("una ruta antigua inválida todavía puede guardar solo su disposición", () => {
        expect(getRouteSaveAvailability({
            hasCurrentVersion: true,
            isReadOnly: false,
            isSaving: false,
            isValid: false,
            semanticDirty: false,
            layoutDirty: true,
        })).toEqual({ canSaveNewVersion: false, canSaveLayout: true });
    });
});
