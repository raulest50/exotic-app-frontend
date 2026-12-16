import { useState, useMemo } from 'react';
import { Box, Button, Input, Heading, Grid, GridItem, Flex, Field, NativeSelect } from '@chakra-ui/react';
import { useAppToast } from "@/components/ui/use-app-toast";
import axios from 'axios';
import { User } from './types.tsx';
import EndPointsURL from '../../../api/EndPointsURL.tsx';
import { TIPOS_IDENTIFICACION, validarIdentificacion, propagacionRequerida, errorIdentificacion, type TipoIdentificacion, type PropagacionIdentificacion } from '../../../features/identificacion/types';
import { ConfirmarIdentificacionDialog } from '../../../features/identificacion/ConfirmarIdentificacionDialog';

type Props = {
    user: User;
    onBack: () => void;
};

interface FormState {
    tipoIdentificacion: TipoIdentificacion;
    numeroIdentificacion: string;
    username: string;
    nombreCompleto: string;
    email: string;
    cel: string;
    direccion: string;
    fechaNacimiento: string;
}

function toFormState(user: User): FormState {
    return {
        tipoIdentificacion: user.tipoIdentificacion ?? 'CC',
        numeroIdentificacion: user.numeroIdentificacion ?? '',
        username: user.username ?? '',
        nombreCompleto: user.nombreCompleto ?? '',
        email: user.email ?? '',
        cel: user.cel ?? '',
        direccion: user.direccion ?? '',
        fechaNacimiento: user.fechaNacimiento ?? '',
    };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type UpdatePayload = Omit<FormState, 'fechaNacimiento'> & { fechaNacimiento: string | null };

export default function EditarUsuario({ user, onBack }: Props) {
    const [form, setForm] = useState<FormState>(toFormState(user));
    const [isLoading, setIsLoading] = useState(false);
    const [pendiente, setPendiente] = useState<{ payload: UpdatePayload; propagacion: PropagacionIdentificacion } | null>(null);
    const toast = useAppToast();
    const endPoints = new EndPointsURL();

    const errors = useMemo(() => {
        const e: Partial<Record<keyof FormState, string>> = {};
        if (!form.username.trim()) e.username = 'El nombre de usuario es requerido';
        if (!form.nombreCompleto.trim()) e.nombreCompleto = 'El nombre completo es requerido';
        if (!form.email.trim()) {
            e.email = 'El correo electrónico es requerido';
        } else if (!EMAIL_REGEX.test(form.email)) {
            e.email = 'Por favor ingrese un correo electrónico válido';
        }
        const errorDocumento = validarIdentificacion(form.tipoIdentificacion, form.numeroIdentificacion);
        if (errorDocumento) e.numeroIdentificacion = errorDocumento;
        return e;
    }, [form]);

    const hasErrors = Object.keys(errors).length > 0;
    // Saving unchanged source data also allows reviewing a discordant legacy link.
    const canSave = !hasErrors;

    function handleChange<K extends keyof FormState>(field: K, value: FormState[K]) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    async function handleSave(confirmation?: PropagacionIdentificacion, frozenPayload?: UpdatePayload) {
        if ((!canSave && !frozenPayload) || isLoading) return;
        const payload: UpdatePayload = frozenPayload ?? { ...form, numeroIdentificacion: form.numeroIdentificacion.trim().toUpperCase(), fechaNacimiento: form.fechaNacimiento || null };
        setIsLoading(true);
        try {
            const url = endPoints.update_user_info.replace('{userId}', user.id.toString());
            await axios.patch(url, { ...payload, confirmacionIdentificacion: confirmation });
            setPendiente(null);
            toast({
                title: 'Usuario actualizado',
                description: 'Los datos del usuario han sido actualizados exitosamente.',
                status: 'success',
                duration: 5000,
                isClosable: true,
            });
            onBack();
        } catch (error: unknown) {
            const propagacion = propagacionRequerida(error);
            if (propagacion) {
                setPendiente({ payload, propagacion });
                return;
            }
            setPendiente(null);
            toast({
                title: 'Error',
                description: errorIdentificacion(error, 'No se pudo actualizar el usuario.'),
                status: 'error',
                duration: 5000,
                isClosable: true,
            });
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Box borderWidth="1px" borderRadius="lg" p={6}>
            <Heading size="md" mb={4}>Editar Usuario — {user.username}</Heading>
            <Grid templateColumns="repeat(2, 1fr)" gap={4}>
                <GridItem>
                    <Field.Root required>
                        <Field.Label>Tipo de identificación</Field.Label>
                        <NativeSelect.Root disabled={isLoading || !!pendiente}><NativeSelect.Field value={form.tipoIdentificacion} onChange={(e) => handleChange('tipoIdentificacion', e.target.value as TipoIdentificacion)}>
                            {Object.entries(TIPOS_IDENTIFICACION).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root>
                    </Field.Root>
                </GridItem>
                <GridItem>
                    <Field.Root required invalid={!!errors.numeroIdentificacion}>
                        <Field.Label>Número de identificación</Field.Label>
                        <Input
                            autoComplete="off"
                            inputMode={form.tipoIdentificacion === 'PASAPORTE' ? 'text' : 'numeric'}
                            maxLength={30}
                            autoCapitalize="characters"
                            value={form.numeroIdentificacion}
                            onChange={(e) => handleChange('numeroIdentificacion', e.target.value)}
                            disabled={isLoading}
                        />
                        {errors.numeroIdentificacion && <Field.ErrorText>{errors.numeroIdentificacion}</Field.ErrorText>}
                    </Field.Root>
                </GridItem>
                <GridItem>
                    <Field.Root required invalid={!!errors.nombreCompleto}>
                        <Field.Label>Nombre Completo</Field.Label>
                        <Input
                            autoComplete="off"
                            value={form.nombreCompleto}
                            onChange={(e) => handleChange('nombreCompleto', e.target.value)}
                            disabled={isLoading}
                        />
                        {errors.nombreCompleto && <Field.ErrorText>{errors.nombreCompleto}</Field.ErrorText>}
                    </Field.Root>
                </GridItem>
                <GridItem>
                    <Field.Root required invalid={!!errors.username}>
                        <Field.Label>Nombre de Usuario</Field.Label>
                        <Input
                            autoComplete="off"
                            value={form.username}
                            onChange={(e) => handleChange('username', e.target.value)}
                            disabled={isLoading}
                        />
                        {errors.username && <Field.ErrorText>{errors.username}</Field.ErrorText>}
                    </Field.Root>
                </GridItem>
                <GridItem>
                    <Field.Root required invalid={!!errors.email}>
                        <Field.Label>Correo Electrónico</Field.Label>
                        <Input
                            autoComplete="off"
                            type="email"
                            value={form.email}
                            onChange={(e) => handleChange('email', e.target.value)}
                            disabled={isLoading}
                        />
                        {errors.email && <Field.ErrorText>{errors.email}</Field.ErrorText>}
                    </Field.Root>
                </GridItem>
                <GridItem>
                    <Field.Root>
                        <Field.Label>Celular</Field.Label>
                        <Input
                            autoComplete="off"
                            value={form.cel}
                            onChange={(e) => handleChange('cel', e.target.value)}
                            disabled={isLoading}
                        />
                    </Field.Root>
                </GridItem>
                <GridItem>
                    <Field.Root>
                        <Field.Label>Dirección</Field.Label>
                        <Input
                            autoComplete="off"
                            value={form.direccion}
                            onChange={(e) => handleChange('direccion', e.target.value)}
                            disabled={isLoading}
                        />
                    </Field.Root>
                </GridItem>
                <GridItem>
                    <Field.Root>
                        <Field.Label>Fecha de Nacimiento</Field.Label>
                        <Input
                            autoComplete="off"
                            type="date"
                            value={form.fechaNacimiento}
                            onChange={(e) => handleChange('fechaNacimiento', e.target.value)}
                            disabled={isLoading}
                        />
                    </Field.Root>
                </GridItem>
            </Grid>
            <Flex gap={4} mt={6}>
                <Button
                    colorPalette="blue"
                    onClick={() => { void handleSave(); }}
                    loading={isLoading}
                    loadingText="Guardando..."
                    disabled={!canSave || !!pendiente}
                >
                    Guardar cambios
                </Button>
                <Button onClick={onBack} disabled={isLoading}>
                    Ir atrás
                </Button>
            </Flex>
            <ConfirmarIdentificacionDialog propagacion={pendiente?.propagacion ?? null} busy={isLoading} onCancel={() => setPendiente(null)}
                onConfirm={() => { if (pendiente) void handleSave(pendiente.propagacion, pendiente.payload); }} />
        </Box>
    );
}
