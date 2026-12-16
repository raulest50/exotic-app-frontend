import { useRef } from 'react';
import { Box, Button, CloseButton, Dialog, Portal, Stack, Text } from '@chakra-ui/react';
import { documentoPersonal, type PropagacionIdentificacion } from './types';

type Props = {
    propagacion: PropagacionIdentificacion | null;
    busy: boolean;
    onCancel: () => void;
    onConfirm: () => void;
};

export function ConfirmarIdentificacionDialog({ propagacion, busy, onCancel, onConfirm }: Props) {
    const cancelButton = useRef<HTMLButtonElement>(null);
    const difieren = propagacion && (propagacion.documentoUsuario.tipoIdentificacion !== propagacion.documentoIntegrante.tipoIdentificacion
        || propagacion.documentoUsuario.numeroIdentificacion !== propagacion.documentoIntegrante.numeroIdentificacion);
    return <Dialog.Root open={!!propagacion} onOpenChange={({ open }) => { if (!open && !busy) onCancel(); }}
        placement="center" size="md" scrollBehavior="inside" closeOnEscape={!busy} closeOnInteractOutside={!busy}
        initialFocusEl={() => cancelButton.current} lazyMount unmountOnExit>
        <Portal><Dialog.Backdrop /><Dialog.Positioner p="3"><Dialog.Content maxH="85dvh">
            <Dialog.Header pe="12"><Dialog.Title>Actualizar identificación en ambos módulos</Dialog.Title></Dialog.Header>
            <Dialog.CloseTrigger asChild><CloseButton aria-label="Cancelar corrección de identificación" disabled={busy} /></Dialog.CloseTrigger>
            <Dialog.Body><Stack gap="4">
                <Dialog.Description>Esta cuenta está vinculada a un integrante. Para mantener sus datos iguales, la corrección debe guardarse en Usuarios y Gestión Humana.</Dialog.Description>
                {propagacion && <>
                    <Box borderWidth="1px" rounded="md" p="3"><Text fontWeight="semibold">Usuario: {propagacion.usuarioNombre}</Text><Text>Actual: {documentoPersonal(propagacion.documentoUsuario)}</Text></Box>
                    <Box borderWidth="1px" rounded="md" p="3"><Text fontWeight="semibold">Integrante: {propagacion.integranteNombre}</Text><Text>Actual: {documentoPersonal(propagacion.documentoIntegrante)}</Text></Box>
                    {difieren && <Text color="fg.warning">Los documentos actuales son diferentes. Al confirmar, ambos quedarán con el documento nuevo indicado abajo.</Text>}
                    <Box bg="bg.muted" p="3" rounded="md" overflowWrap="anywhere"><Text fontWeight="semibold">Documento nuevo en ambos</Text><Text>{documentoPersonal(propagacion.documentoNuevo)}</Text></Box>
                    <Text fontSize="sm" color="fg.muted">La operación se guardará completa o se cancelará completa. Sus cuentas, vínculos y firmas anteriores se conservan.</Text>
                </>}
            </Stack></Dialog.Body>
            <Dialog.Footer flexWrap="wrap"><Button ref={cancelButton} type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancelar</Button>
                <Button type="button" loading={busy} disabled={busy} onClick={onConfirm}>Actualizar en ambos módulos</Button>
            </Dialog.Footer>
        </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>;
}
