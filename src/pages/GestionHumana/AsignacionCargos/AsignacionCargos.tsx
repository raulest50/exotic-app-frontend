import { useEffect, useRef, useState, type FormEvent } from "react";
import axios from "axios";
import { Badge, Box, Button, Field, Flex, Heading, IconButton, Input, NativeSelect, SimpleGrid, Spinner, Stack, Table, Text } from "@chakra-ui/react";
import { LuHistory, LuMinus, LuPlus, LuRefreshCw } from "react-icons/lu";
import { Tooltip } from "@/components/ui/tooltip";
import { documentoPersonal } from '../../../features/identificacion/types';
import BandejaPersonal from "./BandejaPersonal";
import AsignarCargoDialog from "./AsignarCargoDialog";
import HistorialCargoDialog from "./HistorialCargoDialog";
import { asignacionCargosApi, errorAsignacion } from "./asignacionCargosApi";
import { nombreTrabajador, type CatalogoCargos, type EstadoAsignacion, type FiltrosAsignacion, type PaginaAsignacion, type ResultadoAsignacion, type TrabajadorAsignacion } from "./types";

const filtrosIniciales: FiltrosAsignacion = { q: "", estado: "ACTIVO", cargoId: "", asignacion: "TODOS" };
const opcionesAsignacion: Array<{ value: EstadoAsignacion; label: string }> = [
    { value: "TODOS", label: "Todos" }, { value: "SIN_CARGO", label: "Sin cargo" }, { value: "CON_CARGO", label: "Con cargo" },
];
interface SesionAsignacion { trabajadores: TrabajadorAsignacion[]; catalogo: CatalogoCargos; retirar: boolean }

export default function AsignacionCargos({ canEdit }: { canEdit: boolean }) {
    const [filtros, setFiltros] = useState(filtrosIniciales);
    const [busqueda, setBusqueda] = useState("");
    const [page, setPage] = useState(0);
    const [revision, setRevision] = useState(0);
    const [pagina, setPagina] = useState<PaginaAsignacion<TrabajadorAsignacion> | null>(null);
    const [catalogo, setCatalogo] = useState<CatalogoCargos | null>(null);
    const [seleccion, setSeleccion] = useState<TrabajadorAsignacion[]>([]);
    const [loading, setLoading] = useState(true);
    const [preparando, setPreparando] = useState(false);
    const [error, setError] = useState("");
    const [errorCargos, setErrorCargos] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [historial, setHistorial] = useState<TrabajadorAsignacion | null>(null);
    const [sesion, setSesion] = useState<SesionAsignacion | null>(null);
    const preparandoRef = useRef(false);
    const vigente = useRef(true);

    useEffect(() => {
        vigente.current = true;
        return () => { vigente.current = false; };
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true); setError("");
        asignacionCargosApi.trabajadores(filtros, page, 10, controller.signal)
            .then((data) => {
                if (controller.signal.aborted) return;
                if (page > 0 && page >= data.totalPages) setPage(Math.max(0, data.totalPages - 1));
                else setPagina(data);
            })
            .catch((cause: unknown) => { if (!axios.isCancel(cause)) { setPagina(null); setError(errorAsignacion(cause)); } })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [filtros, page, revision]);

    useEffect(() => {
        const controller = new AbortController();
        asignacionCargosApi.cargos(controller.signal)
            .then((data) => { if (!controller.signal.aborted) { setCatalogo(data); setErrorCargos(""); } })
            .catch((cause: unknown) => { if (!axios.isCancel(cause)) setErrorCargos(errorAsignacion(cause)); });
        return () => controller.abort();
    }, [revision]);

    const cambiarAsignacion = (asignacion: EstadoAsignacion) => {
        setPage(0); setFiltros((actual) => ({ ...actual, asignacion, cargoId: "" }));
    };
    const buscar = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault(); setPage(0); setFiltros((actual) => ({ ...actual, q: busqueda.trim() }));
    };
    const alternarSeleccion = (trabajador: TrabajadorAsignacion) => {
        if (!canEdit || preparando) return;
        setSeleccion((actual) => actual.some((item) => item.empleadoId === trabajador.empleadoId)
            ? actual.filter((item) => item.empleadoId !== trabajador.empleadoId) : [...actual, trabajador]);
    };
    const quitar = (empleadoId: number) => setSeleccion((actual) => actual.filter((item) => item.empleadoId !== empleadoId));
    const agregarPagina = () => {
        if (!canEdit || preparando || loading) return;
        setSeleccion((actual) => [...actual, ...(pagina?.content ?? []).filter((item) => !actual.some((seleccionado) => seleccionado.empleadoId === item.empleadoId))]);
    };
    const iniciar = async (retirar: boolean) => {
        if (!canEdit || seleccion.length === 0 || preparandoRef.current) return;
        preparandoRef.current = true; setPreparando(true); setError(""); setMensaje("");
        try {
            const actual = await asignacionCargosApi.cargos();
            if (!vigente.current) return;
            setCatalogo(actual); setSesion({ trabajadores: [...seleccion], catalogo: actual, retirar });
        } catch (cause) { if (vigente.current) setError(errorAsignacion(cause)); }
        finally { preparandoRef.current = false; if (vigente.current) setPreparando(false); }
    };
    const actualizarSeleccion = (trabajadores: TrabajadorAsignacion[], nuevoCatalogo: CatalogoCargos) => {
        const actualizados = new Map(trabajadores.map((trabajador) => [trabajador.empleadoId, trabajador]));
        setSeleccion((actual) => actual.map((trabajador) => actualizados.get(trabajador.empleadoId) ?? trabajador));
        setCatalogo(nuevoCatalogo);
        setRevision((value) => value + 1);
    };
    const guardado = (resultado: ResultadoAsignacion, revisados: number[]) => {
        const ids = new Set(revisados);
        setSeleccion((actual) => actual.filter((trabajador) => !ids.has(trabajador.empleadoId)));
        setSesion(null); setMensaje(`${resultado.actualizados.length} ${resultado.actualizados.length === 1 ? "movimiento guardado" : "movimientos guardados"}. Lote ${resultado.loteId}.`); setRevision((value) => value + 1);
    };
    const fueraDeVista = seleccion.filter((trabajador) => !pagina?.content.some((item) => item.empleadoId === trabajador.empleadoId)).length;
    const porAgregar = (pagina?.content ?? []).filter((trabajador) => !seleccion.some((item) => item.empleadoId === trabajador.empleadoId)).length;
    const cargoFiltro = catalogo?.cargos.find((cargo) => cargo.idCargo === filtros.cargoId);

    return <Stack as="section" aria-label="Asignación de cargos" gap={6} minW={0} pb={{ base: 36, md: 6 }}>
        <Flex justify="space-between" gap={3} flexWrap="wrap" align="start">
            <Box><Heading as="h2" size="xl">Asignación de cargos</Heading><Text color="fg.muted" mt={1}>Asigne integrantes a los cargos del organigrama. Cada persona puede tener como máximo un cargo vigente.</Text></Box>
            <Button variant="outline" disabled={loading || preparando} onClick={() => setRevision((value) => value + 1)}><LuRefreshCw />Actualizar lista</Button>
        </Flex>
        {!canEdit && <Text color="fg.muted">Modo de consulta. Puede filtrar integrantes y consultar su historial.</Text>}
        <Stack gap={4} borderWidth="1px" rounded="lg" p={{ base: 3, md: 5 }}>
            <Flex role="group" aria-label="Filtrar por asignación" gap={2} flexWrap="wrap">
                {opcionesAsignacion.map((opcion) => <Button key={opcion.value} variant={filtros.asignacion === opcion.value ? "solid" : "outline"} colorPalette="blue" aria-pressed={filtros.asignacion === opcion.value} onClick={() => cambiarAsignacion(opcion.value)}>{opcion.label}</Button>)}
            </Flex>
            <form onSubmit={buscar}><SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} gap={4} alignItems="end">
                <Field.Root><Field.Label htmlFor="asignacion-buscar">Buscar integrante</Field.Label><Flex gap={2}><Input id="asignacion-buscar" type="search" maxLength={160} placeholder="Documento, nombre o apellido" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} /><Button type="submit" variant="outline">Buscar</Button></Flex></Field.Root>
                <Field.Root><Field.Label htmlFor="asignacion-cargo-actual">Cargo actual</Field.Label><NativeSelect.Root disabled={filtros.asignacion === "SIN_CARGO" || !catalogo}><NativeSelect.Field id="asignacion-cargo-actual" value={filtros.cargoId} onChange={(event) => { setPage(0); setFiltros((actual) => ({ ...actual, cargoId: event.target.value, asignacion: event.target.value ? "CON_CARGO" : actual.asignacion })); }}><option value="">{filtros.asignacion === "SIN_CARGO" ? "No aplica: sin cargo" : "Todos los cargos"}</option>{catalogo?.cargos.map((cargo) => <option key={cargo.idCargo} value={cargo.idCargo}>{cargo.tituloCargo} · {cargo.departamento}</option>)}</NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
                <Field.Root><Field.Label htmlFor="asignacion-estado">Estado del integrante</Field.Label><NativeSelect.Root><NativeSelect.Field id="asignacion-estado" value={filtros.estado} onChange={(event) => { setPage(0); setFiltros((actual) => ({ ...actual, estado: event.target.value as FiltrosAsignacion["estado"] })); }}><option value="ACTIVO">Activos</option><option value="INACTIVO">Inactivos</option><option value="TODOS">Todos los estados</option></NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
            </SimpleGrid></form>
            <Flex justify="space-between" gap={3} flexWrap="wrap" align="center"><Text fontSize="sm" color="fg.muted">El cargo actual filtra la lista; el destino se elige después, al asignar.</Text><Button size="sm" variant="ghost" onClick={() => { setBusqueda(""); setFiltros(filtrosIniciales); setPage(0); }}>Limpiar filtros</Button></Flex>
        </Stack>
        {mensaje && <Text role="status" color="fg.success" overflowWrap="anywhere">{mensaje}</Text>}
        {(error || errorCargos) && <Box role="alert"><Text color="fg.error">{error || errorCargos}</Text><Button mt={2} variant="outline" size="sm" onClick={() => setRevision((value) => value + 1)}>Reintentar consulta</Button></Box>}
        <Flex justify="space-between" gap={3} align="center" flexWrap="wrap"><Text color="fg.muted" fontSize="sm">{pagina?.totalElements ?? 0} integrantes{cargoFiltro ? ` · Cargo actual: ${cargoFiltro.tituloCargo}` : filtros.asignacion === "SIN_CARGO" ? " sin cargo asignado" : filtros.asignacion === "CON_CARGO" ? " con cargo asignado" : ""}</Text>{canEdit && <Button size="sm" variant="outline" disabled={loading || preparando || porAgregar === 0} onClick={agregarPagina}><LuPlus />{porAgregar > 0 ? `Añadir esta página (${porAgregar})` : "Página añadida"}</Button>}</Flex>
        <Text role="status" aria-live="polite" fontSize="sm" color="fg.muted">{seleccion.length > 0 ? `${seleccion.length} ${seleccion.length === 1 ? "integrante" : "integrantes"} en bandeja. ${fueraDeVista > 0 ? `${fueraDeVista} fuera de esta vista.` : ""}` : canEdit ? "Use + para añadir integrantes a la bandeja." : ""}</Text>
        {loading && <Text role="status"><Spinner size="sm" mr={2} />Consultando integrantes…</Text>}
        {!loading && !error && pagina?.content.length === 0 && <Box p={8} borderWidth="1px" rounded="lg"><Text>No hay integrantes que coincidan con estos filtros.</Text></Box>}
        {!!pagina?.content.length && <Box overflowX="auto" aria-busy={loading}><Table.Root size="sm" variant="line"><Table.Header><Table.Row><Table.ColumnHeader>Integrante</Table.ColumnHeader><Table.ColumnHeader>Cargo actual</Table.ColumnHeader><Table.ColumnHeader textAlign="end">Acciones</Table.ColumnHeader></Table.Row></Table.Header><Table.Body>
            {pagina.content.map((trabajador) => {
                const seleccionado = seleccion.some((item) => item.empleadoId === trabajador.empleadoId);
                const nombre = nombreTrabajador(trabajador);
                return <Table.Row key={trabajador.empleadoId} bg={seleccionado ? "bg.subtle" : undefined}><Table.Cell minW="180px"><Text fontWeight="semibold" lineHeight={2}>{nombre}</Text><Text fontSize="xs" color="fg.muted" lineHeight={2}>{documentoPersonal(trabajador)} · {trabajador.estado === "ACTIVO" ? "Activo" : "Inactivo"}</Text></Table.Cell><Table.Cell minW="200px">{trabajador.cargoActualId ? <><Text>{trabajador.cargoActualTitulo}</Text><Text fontSize="xs" color="fg.muted">{catalogo?.cargos.find((cargo) => cargo.idCargo === trabajador.cargoActualId)?.departamento || trabajador.departamento}</Text></> : <><Badge variant="outline">Sin cargo asignado</Badge>{trabajador.cargoAnteriorTexto && <Text mt={1} fontSize="xs" color="fg.muted">Texto anterior: {trabajador.cargoAnteriorTexto} · Sin vínculo con el organigrama</Text>}</>}</Table.Cell><Table.Cell><Flex justify="end" gap={2} align="center" flexWrap="wrap">{seleccionado && <Text fontSize="xs" color="fg.muted">En bandeja</Text>}<Tooltip content="Historial de cargos"><IconButton aria-label={`Ver historial de cargos de ${nombre}`} size="sm" variant="ghost" disabled={loading || preparando} onClick={() => setHistorial(trabajador)}><LuHistory /></IconButton></Tooltip>{canEdit && <Tooltip content={seleccionado ? "Quitar de la bandeja" : "Añadir a la bandeja"}><IconButton aria-label={`${seleccionado ? "Quitar a" : "Añadir a"} ${nombre} ${seleccionado ? "de" : "a"} la bandeja`} aria-pressed={seleccionado} variant={seleccionado ? "solid" : "outline"} colorPalette="blue" size="sm" disabled={loading || preparando} onClick={() => alternarSeleccion(trabajador)}>{seleccionado ? <LuMinus /> : <LuPlus />}</IconButton></Tooltip>}</Flex></Table.Cell></Table.Row>;
            })}
        </Table.Body></Table.Root></Box>}
        {pagina && pagina.totalPages > 1 && <Flex as="nav" aria-label="Paginación de integrantes" justify="center" align="center" gap={3} flexWrap="wrap"><Button variant="outline" disabled={loading || page === 0} onClick={() => setPage((value) => value - 1)}>Anterior</Button><Text fontSize="sm">Página {pagina.number + 1} de {pagina.totalPages} · {pagina.totalElements} integrantes</Text><Button variant="outline" disabled={loading || page >= pagina.totalPages - 1} onClick={() => setPage((value) => value + 1)}>Siguiente</Button></Flex>}
        {canEdit && <BandejaPersonal trabajadores={seleccion} fueraDeVista={fueraDeVista} busy={preparando} onRemove={quitar} onClear={() => setSeleccion([])} onAsignar={() => { void iniciar(false); }} onRetirar={() => { void iniciar(true); }} />}
        {sesion && canEdit && <AsignarCargoDialog iniciales={sesion.trabajadores} catalogoInicial={sesion.catalogo} retirar={sesion.retirar} onClose={() => setSesion(null)} onActualizarSeleccion={actualizarSeleccion} onSaved={guardado} />}
        {historial && <HistorialCargoDialog key={historial.empleadoId} trabajador={historial} onClose={() => setHistorial(null)} />}
    </Stack>;
}
