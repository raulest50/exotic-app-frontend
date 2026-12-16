// src/components/UserViewer.tsx
import { useEffect, useState } from 'react';
import {
    Accordion,
    Box,
    Button,
    Flex,
    IconButton,
    Menu,
    Spacer,
    Table,
    Text,
    Portal,
} from '@chakra-ui/react';
import { useAppToast } from "@/components/ui/use-app-toast";
import { BsThreeDotsVertical } from 'react-icons/bs';
import axios from 'axios';
import { tabsForModule } from '../../../auth/moduleTabDefinitions.ts';
import EndPointsURL from "../../../api/EndPointsURL.tsx";
import { User, type ModuloAccesoFE } from './types.tsx';
import { Modulo } from './types.tsx';
import { documentoPersonal } from '../../../features/identificacion/types';

type Props = {
    setViewMode: (viewMode: number) => void;
    usersRefreshKey: number;
    onEditUser: (user: User) => void;
    onEditPermissions: (user: User) => void;
    canManageSignatures: boolean;
    onConfigureSignature: (user: User) => void;
};

function isModulo(value: string): value is Modulo {
    return Object.values(Modulo).includes(value as Modulo);
}

function tabDisplayLabel(moduloRaw: string | undefined, tabId: string): string {
    if (!moduloRaw || !isModulo(moduloRaw)) return tabId;
    const def = tabsForModule(moduloRaw).find((t) => t.tabId === tabId);
    return def?.label ?? tabId;
}

export default function UserViewer({
    setViewMode,
    usersRefreshKey,
    onEditUser,
    onEditPermissions,
    canManageSignatures,
    onConfigureSignature,
}: Props) {

    const [users, setUsers] = useState<User[]>([]);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);

    const [isCreatingUser, setIsCreatingUser] = useState(false);
    const [isDeletingUser, setIsDeletingUser] = useState(false);
    const [isActivatingUser, setIsActivatingUser] = useState(false);
    const [isDeactivatingUser, setIsDeactivatingUser] = useState(false);

    const isLoading = isCreatingUser || isDeletingUser || isActivatingUser || isDeactivatingUser;

    const toast = useAppToast();
    const endPoints = new EndPointsURL();

    const fetchUsers = async () => {
        try {
            const response = await axios.get<User[]>(`${endPoints.domain}/usuarios`);
            const list = response.data;
            setUsers(list);
            setSelectedUser((prev) => {
                if (!prev) return null;
                return list.find((u) => u.id === prev.id) ?? prev;
            });
        } catch {
            toast({
                title: 'Error',
                description: 'No se pudieron cargar los usuarios.',
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    useEffect(() => {
        if (usersRefreshKey > 0) {
            fetchUsers();
        }
    }, [usersRefreshKey]);

    const handleUserSelect = (user: User) => {
        setSelectedUser(user);
    };

    const handleDeleteUser = async () => {
        if (!selectedUser) return;
        if (selectedUser.username.toLowerCase() === 'master') {
            toast({
                title: 'Acción no permitida',
                description: 'El usuario master no se puede eliminar.',
                status: 'warning',
                duration: 5000,
                isClosable: true,
            });
            return;
        }

        setIsDeletingUser(true);
        try {
            await axios.delete(`${endPoints.domain}/usuarios/${selectedUser.id}`);
            toast({
                title: 'Usuario eliminado',
                description: 'El usuario ha sido eliminado exitosamente.',
                status: 'success',
                duration: 5000,
                isClosable: true,
            });
            setSelectedUser(null);
            fetchUsers();
        } catch {
            toast({
                title: 'Error',
                description: 'No se pudo eliminar el usuario.',
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setIsDeletingUser(false);
        }
    };

    const handleDeactivateUser = async () => {
        if (!selectedUser) return;
        if (selectedUser.username.toLowerCase() === 'master') {
            toast({
                title: 'Acción no permitida',
                description: 'El usuario master no se puede desactivar.',
                status: 'warning',
                duration: 5000,
                isClosable: true,
            });
            return;
        }

        if (selectedUser.estado !== 1) {
            toast({
                title: 'Acción no permitida',
                description: 'El usuario ya está desactivado.',
                status: 'warning',
                duration: 5000,
                isClosable: true,
            });
            return;
        }

        setIsDeactivatingUser(true);
        try {
            const response = await axios.put(
                endPoints.deactivate_user.replace('{userId}', selectedUser.id.toString())
            );
            toast({
                title: 'Usuario desactivado',
                description: 'El usuario ha sido desactivado exitosamente.',
                status: 'success',
                duration: 5000,
                isClosable: true,
            });
            setSelectedUser(response.data);
            fetchUsers();
        } catch {
            toast({
                title: 'Error',
                description: 'No se pudo desactivar el usuario.',
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setIsDeactivatingUser(false);
        }
    };

    const handleActivateUser = async () => {
        if (!selectedUser) return;

        if (selectedUser.username.toLowerCase() === 'master') {
            toast({
                title: 'Acción no permitida',
                description: 'El usuario master siempre está activo.',
                status: 'warning',
                duration: 5000,
                isClosable: true,
            });
            return;
        }

        if (selectedUser.estado !== 2) {
            toast({
                title: 'Acción no permitida',
                description: 'El usuario ya está activo.',
                status: 'warning',
                duration: 5000,
                isClosable: true,
            });
            return;
        }

        setIsActivatingUser(true);
        try {
            const response = await axios.put(
                endPoints.activate_user.replace('{userId}', selectedUser.id.toString())
            );
            toast({
                title: 'Usuario activado',
                description: 'El usuario ha sido activado exitosamente.',
                status: 'success',
                duration: 5000,
                isClosable: true,
            });
            setSelectedUser(response.data);
            fetchUsers();
        } catch {
            toast({
                title: 'Error',
                description: 'No se pudo activar el usuario.',
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setIsActivatingUser(false);
        }
    };

    const handleCreateUser = () => {
        setIsCreatingUser(true);
        setViewMode(1);
        setTimeout(() => setIsCreatingUser(false), 500);
    };

    const modulosDelUsuario: ModuloAccesoFE[] = selectedUser?.moduloAccesos ?? [];

    return (
        <Box p={4}>

            <Text fontSize="2xl" mb={4}>
                Creación de Usuarios y Asignación de Accesos
            </Text>
            <Flex mb={4}>
                <Button
                    colorPalette="blue"
                    mr={4}
                    onClick={handleCreateUser}
                    loading={isCreatingUser}
                    disabled={isLoading}
                >
                    Crear Nuevo Usuario
                </Button>
                <Button
                    colorPalette="red"
                    onClick={handleDeleteUser}
                    loading={isDeletingUser}
                    disabled={
                        isLoading ||
                        !selectedUser ||
                        selectedUser.username.toLowerCase() === 'master'
                    }
                    mr={4}
                >
                    Eliminar Usuario
                </Button>
                <Button
                    colorPalette="orange"
                    onClick={handleDeactivateUser}
                    loading={isDeactivatingUser}
                    disabled={
                        isLoading ||
                        !selectedUser ||
                        selectedUser.username.toLowerCase() === 'master' ||
                        selectedUser.estado !== 1
                    }
                    mr={4}
                >
                    Desactivar Usuario
                </Button>
                <Button
                    colorPalette="green"
                    onClick={handleActivateUser}
                    loading={isActivatingUser}
                    disabled={
                        isLoading ||
                        !selectedUser ||
                        selectedUser.username.toLowerCase() === 'master' ||
                        selectedUser.estado !== 2
                    }
                >
                    Activar Usuario
                </Button>
            </Flex>
            <Flex>
                <Box flex="2">
                    <Table.Root variant="line">
                        <Table.Header>
                            <Table.Row>
                                <Table.ColumnHeader>ID</Table.ColumnHeader>
                                <Table.ColumnHeader>Identificación</Table.ColumnHeader>
                                <Table.ColumnHeader>Username</Table.ColumnHeader>
                                <Table.ColumnHeader>Nombre Completo</Table.ColumnHeader>
                                <Table.ColumnHeader>Estado</Table.ColumnHeader>
                                <Table.ColumnHeader>Acciones</Table.ColumnHeader>
                            </Table.Row>
                        </Table.Header>
                        <Table.Body>
                            {users.map((user) => (
                                <Table.Row
                                    key={user.id}
                                    onClick={() => handleUserSelect(user)}
                                    _hover={{ bg: 'app.rowActiveBlue', cursor: 'pointer' }}
                                    bg={
                                        selectedUser?.id === user.id
                                            ? 'app.rowSelectedBlue'
                                            : user.username.toLowerCase() === 'master'
                                                ? 'app.rowMasterGreen'
                                                : user.estado === 1
                                                    ? 'app.rowSelectedGreen'
                                                    : 'app.rowWarningOrange'
                                    }
                                >
                                    <Table.Cell>{user.id}</Table.Cell>
                                    <Table.Cell>{documentoPersonal(user)}</Table.Cell>
                                    <Table.Cell>{user.username}</Table.Cell>
                                    <Table.Cell>{user.nombreCompleto}</Table.Cell>
                                    <Table.Cell>{user.username.toLowerCase() === 'master' ? 'Activo' : user.estado === 1 ? 'Activo' : 'Inactivo'}</Table.Cell>
                                    <Table.Cell onClick={(e) => e.stopPropagation()}>
                                        <Menu.Root>
                                            <Menu.Trigger asChild>
                                                <IconButton
                                                    variant="ghost"
                                                    size="sm"
                                                    aria-label="Acciones"
                                                    disabled={
                                                        isLoading ||
                                                        ['master', 'super_master'].includes(user.username.toLowerCase())
                                                    }
                                                >
                                                    <BsThreeDotsVertical />
                                                </IconButton>
                                            </Menu.Trigger>
                                            <Portal><Menu.Positioner><Menu.Content>
                                                        <Menu.Item onSelect={() => onEditUser(user)} value='item-0'>
                                                            Editar campos
                                                        </Menu.Item>
                                                        <Menu.Item onSelect={() => onEditPermissions(user)} value='item-1'>
                                                            Editar permisos y accesos
                                                        </Menu.Item>
                                                        {canManageSignatures ? (
                                                            <Menu.Item onSelect={() => onConfigureSignature(user)} value='item-2'>
                                                                Configurar firma visual
                                                            </Menu.Item>
                                                        ) : null}
                                                    </Menu.Content></Menu.Positioner></Portal>
                                        </Menu.Root>
                                    </Table.Cell>
                                </Table.Row>
                            ))}
                        </Table.Body>
                    </Table.Root>
                </Box>
                <Spacer />
                <Box flex="1" borderWidth="1px" borderRadius="md" p={4} maxW="420px">
                    <Text fontSize="lg" mb={2}>
                        Accesos por módulo
                    </Text>
                    {selectedUser ? (
                        modulosDelUsuario.length > 0 ? (
                            <Accordion.Root collapsible>
                                {modulosDelUsuario.map((ma) => {
                                    const modStr =
                                        typeof ma.modulo === 'string' ? ma.modulo : String(ma.modulo ?? '');
                                    const title = modStr ? modStr.replace(/_/g, ' ') : 'Desconocido';
                                    return (
                                        <Accordion.Item key={ma.id} value={String(ma.id)}>
                                            <Accordion.ItemTrigger px={2}>
                                                <Box flex="1" textAlign="left">
                                                    <Text fontWeight="medium" fontSize="sm">
                                                        {title}
                                                    </Text>
                                                    <Text fontSize="xs" color="app.textSubtle">
                                                        ID {ma.id}
                                                    </Text>
                                                </Box>
                                                <Accordion.ItemIndicator />
                                            </Accordion.ItemTrigger>
                                            <Accordion.ItemContent pb={3} pt={0} px={2} animation='none'><Accordion.ItemBody>
                                                    {ma.tabs?.length ? (
                                                        <Box as="ul" pl={4} fontSize="sm">
                                                            {ma.tabs.map((t) => (
                                                                <Text as="li" key={t.id ?? `${t.tabId}-${t.nivel}`}>
                                                                    {tabDisplayLabel(modStr, t.tabId)}{' '}
                                                                    <Text as="span" color="app.textSubtle" fontSize="xs">
                                                                        ({t.tabId}) — nivel {t.nivel}
                                                                    </Text>
                                                                </Text>
                                                            ))}
                                                        </Box>
                                                    ) : (
                                                        <Text fontSize="sm" color="app.textSubtle">
                                                            —
                                                        </Text>
                                                    )}
                                                </Accordion.ItemBody></Accordion.ItemContent>
                                        </Accordion.Item>
                                    );
                                })}
                            </Accordion.Root>
                        ) : (
                            <Text fontSize="sm">No hay accesos asignados</Text>
                        )
                    ) : (
                        <Text>No hay usuario seleccionado.</Text>
                    )}
                </Box>
            </Flex>
        </Box>
    );
}
