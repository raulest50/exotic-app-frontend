import { Box, Flex, Heading, Stack, Text } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { AppVersionBadges } from "./AppVersionBadges";
import { ColorModeButton } from "./ui/color-mode";
import { emptyAppVersion, type AppVersion } from "../utils/appVersion";

const frontendCI: AppVersion = {
    ...emptyAppVersion("frontend", "github-actions"),
    revision: "1".repeat(40),
    commitMessage: "Mejorar los detalles de versión\n\nMostrar el mensaje del commit con tildes: versión y compilación.\nConservar el SHA de la construcción.",
    committedAt: "2026-12-04T09:30:00-05:00",
    builtAt: "2026-12-04T15:05:00Z",
    dirty: false,
    ciRunNumber: "184", ciRunId: "39821840000", ciRunAttempt: "1",
    buildRunId: "49821840000", buildRunAttempt: "2",
};
const backendCI: AppVersion = {
    ...frontendCI, component: "backend", revision: "a".repeat(40),
    commitMessage: "Incluir el mensaje del commit en la identidad del backend",
    ciRunNumber: "267", ciRunId: "39822670000",
};

function Example({ children }: { children: ReactNode }) {
    return (
        <Box p={{ base: 3, md: 6 }} maxW="48rem">
            <Stack gap={4}>
                <Flex gap={3} align="center" wrap="wrap" borderBottomWidth="1px" pb={3}>
                    <Heading as="h2" size="xl" fontFamily="Comfortaa Variable">Inicio</Heading>
                    {children}
                </Flex>
                <Text color="app.textMuted" fontSize="sm">Ejemplos aislados. Abre las etiquetas con clic, Enter o Espacio y cierra el diálogo con Escape.</Text>
                <Box><ColorModeButton /></Box>
            </Stack>
        </Box>
    );
}

export const ContadoresCI = () => (
    <Example>
        <AppVersionBadges initialFrontendVersion={frontendCI} initialBackendVersion={backendCI} loadFrontendVersion={null} loadBackendVersion={null} />
    </Example>
);

export const DesarrolloYLocal = () => (
    <Example>
        <AppVersionBadges
            initialFrontendVersion={{ ...frontendCI, origin: "development", dirty: true, builtAt: null, ciRunNumber: null, ciRunId: null, buildRunId: null }}
            initialBackendVersion={{ ...backendCI, origin: "manual", ciRunNumber: null, ciRunId: null, buildRunId: null }}
            loadFrontendVersion={null}
            loadBackendVersion={null}
        />
    </Example>
);

export const DesarrolloEnVivo = () => (
    <Example><AppVersionBadges loadBackendVersion={null} /></Example>
);

export const SinMetadatos = () => (
    <Example>
        <AppVersionBadges initialFrontendVersion={null} initialBackendVersion={null} loadFrontendVersion={null} loadBackendVersion={null} />
    </Example>
);

export const MensajeComoTexto = () => (
    <Example>
        <AppVersionBadges
            initialFrontendVersion={{ ...frontendCI, commitMessage: '<script>alert("texto literal")</script>\n\nSegunda línea <b>sin HTML</b>.\n' + "TextoLargo".repeat(50) }}
            initialBackendVersion={{ ...backendCI, commitMessage: null }}
            loadFrontendVersion={null}
            loadBackendVersion={null}
        />
    </Example>
);

export const DatosInvalidosYFalloOpcional = () => (
    <Example>
        <AppVersionBadges
            initialFrontendVersion={{ component: "frontend", origin: "github-actions", revision: "incompleto", ciRunNumber: "abc", committedAt: "fecha inválida", builtAt: "2026-02-30T12:00:00Z" }}
            initialBackendVersion={[]}
            loadFrontendVersion={null}
            loadBackendVersion={async () => { throw new Error("Fallo opcional simulado; sin red."); }}
        />
    </Example>
);
