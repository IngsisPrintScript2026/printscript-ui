import App from './App.tsx'
import './index.css'
import {createRoot} from "react-dom/client";
import {PaginationProvider} from "./contexts/paginationProvider.tsx";
import {SnackbarProvider} from "./contexts/snackbarProvider.tsx";
import {loadRuntimeConfig} from "./config/runtimeConfig.ts";

const root = createRoot(document.getElementById('root')!);

loadRuntimeConfig()
    .then(() => root.render(
        <PaginationProvider>
            <SnackbarProvider>
                <App />
            </SnackbarProvider>
        </PaginationProvider>
    ))
    .catch((error) => {
        console.error("Could not load runtime config:", error);
        root.render(<p role="alert">No se pudo cargar la configuración de la aplicación.</p>);
    });