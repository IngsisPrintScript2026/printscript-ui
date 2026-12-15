export interface RuntimeConfig {
    auth0Domain: string;
    auth0ClientId: string;
    auth0Audience: string;
    apiBaseUrl: string;
    apiUserBaseUrl: string;
    apiPrefix: string;
}

const REQUIRED: (keyof RuntimeConfig)[] = [
    "auth0Domain",
    "auth0ClientId",
    "auth0Audience",
    "apiBaseUrl",
    "apiUserBaseUrl",
];

let config: RuntimeConfig | null = null;

const fromViteEnv = (): Partial<RuntimeConfig> => ({
    auth0Domain: import.meta.env.VITE_AUTH0_DOMAIN,
    auth0ClientId: import.meta.env.VITE_AUTH0_CLIENT_ID,
    auth0Audience: import.meta.env.VITE_AUTH0_AUDIENCE,
    apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
    apiUserBaseUrl: import.meta.env.VITE_API_USER_BASE_URL,
    apiPrefix: import.meta.env.VITE_API_PREFIX,
});

const fromServer = async (): Promise<Partial<RuntimeConfig>> => {
    const response = await fetch("/config.json", {cache: "no-store"});
    if (!response.ok) {
        throw new Error(`/config.json: HTTP ${response.status}`);
    }
    return response.json();
};

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
    const raw = import.meta.env.DEV ? fromViteEnv() : await fromServer();
    const missing = REQUIRED.filter((key) => !raw[key]?.trim());
    if (missing.length > 0) {
        throw new Error(`Missing config: ${missing.join(", ")}`);
    }
    config = {...raw, apiPrefix: raw.apiPrefix ?? ""} as RuntimeConfig;
    return config;
}

export function getConfig(): RuntimeConfig {
    if (!config) {
        throw new Error("Runtime config not loaded yet");
    }
    return config;
}
