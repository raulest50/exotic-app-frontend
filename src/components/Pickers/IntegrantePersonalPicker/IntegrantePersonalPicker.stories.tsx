import { useEffect, useState } from 'react';
import { Badge, Box, Button, Text, VStack } from '@chakra-ui/react';
import axios from 'axios';
import IntegrantePersonalPicker from './IntegrantePersonalPicker.tsx';
import {
    EstadoIntegrante,
    getEstadoIntegranteText,
    IntegrantePersonal,
} from '../../../pages/GestionHumana/types.tsx';
import { documentoPersonal } from '../../../features/identificacion/types';

const integrantesMock: IntegrantePersonal[] = [
    {
        id: 10101010,
        tipoIdentificacion: 'CC',
        numeroIdentificacion: '0010101010',
        nombres: 'Laura',
        apellidos: 'Rojas Peña',
        cargo: 'Analista RH',
        departamento: 'ADMINISTRATIVO',
        estado: EstadoIntegrante.ACTIVO,
    },
    {
        id: 20202020,
        tipoIdentificacion: 'PASAPORTE',
        numeroIdentificacion: 'AB202020',
        nombres: 'Carlos',
        apellidos: 'Mejía Torres',
        cargo: 'Operario',
        departamento: 'PRODUCCION',
        estado: EstadoIntegrante.ACTIVO,
    },
    {
        id: 30303030,
        tipoIdentificacion: 'CE',
        numeroIdentificacion: '30303030',
        nombres: 'María',
        apellidos: 'Gómez Díaz',
        cargo: 'Auxiliar',
        departamento: 'PRODUCCION',
        estado: EstadoIntegrante.INACTIVO,
    },
];

export const Default = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [selectedIntegrante, setSelectedIntegrante] = useState<IntegrantePersonal | null>(null);

    useEffect(() => {
        const originalGet = axios.get;
        axios.get = (async () => ({
            data: {
                content: integrantesMock,
                number: 0,
                totalPages: 1,
                totalElements: integrantesMock.length,
            },
            status: 200,
            statusText: 'OK',
            headers: {},
            config: {},
        })) as unknown as typeof axios.get;

        return () => {
            axios.get = originalGet;
        };
    }, []);

    return (
        <VStack gap={4} align="start" p={5}>
            <Button colorPalette="blue" onClick={() => setIsOpen(true)}>
                Abrir selector de integrante
            </Button>

            {selectedIntegrante ? (
                <Box p={4} borderWidth="1px" borderRadius="md" bg="gray.50" width="100%">
                    <Text fontWeight="bold">Integrante seleccionado:</Text>
                    <Text>Identificación: {documentoPersonal(selectedIntegrante)}</Text>
                    <Text>
                        Nombre: {selectedIntegrante.nombres} {selectedIntegrante.apellidos}
                    </Text>
                    <Text>Cargo: {selectedIntegrante.cargo ?? '-'}</Text>
                    <Text>Departamento: {selectedIntegrante.departamento ?? '-'}</Text>
                    <Badge colorPalette="green">{getEstadoIntegranteText(selectedIntegrante.estado)}</Badge>
                </Box>
            ) : (
                <Text>Sin integrante seleccionado</Text>
            )}

            <IntegrantePersonalPicker
                isOpen={isOpen}
                onClose={() => setIsOpen(false)}
                onSelectIntegrante={setSelectedIntegrante}
                initialSelectedId={selectedIntegrante?.id}
            />
        </VStack>
    );
};

export default {
    title: 'Components/Pickers/IntegrantePersonalPicker',
    component: IntegrantePersonalPicker,
};
