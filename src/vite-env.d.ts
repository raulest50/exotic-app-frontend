/// <reference types="vite/client" />

declare const __EXOTIC_APP_VERSION__: import("./utils/appVersion").AppVersion;

interface ImportMetaEnv {
    readonly VITE_API_BASE_URL?: string;
    readonly VITE_APP_ENV?: string;
}
