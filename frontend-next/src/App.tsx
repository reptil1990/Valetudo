import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SnackbarProvider } from "notistack";
import React from "react";
import { HashRouter } from "react-router-dom";
import { Toast } from "./components";
import { AppRoutes } from "./routes";
import { CapabilitiesProvider } from "./shell/CapabilitiesProvider";
import { ErrorBoundary } from "./shell/ErrorBoundary";
import { ThemeProvider } from "./shell/ThemeProvider";

const defaultQueryClient = new QueryClient();

const toastComponents = {
    default: Toast,
    success: Toast,
    error: Toast,
    warning: Toast,
    info: Toast,
};

const App = ({queryClient = defaultQueryClient}: { queryClient?: QueryClient }): React.ReactElement => {
    return (
        <ErrorBoundary>
            <QueryClientProvider client={queryClient}>
                <SnackbarProvider
                    maxSnack={3}
                    autoHideDuration={5000}
                    anchorOrigin={{vertical: "top", horizontal: "center"}}
                    Components={toastComponents}
                >
                    <ThemeProvider>
                        <CapabilitiesProvider>
                            <HashRouter>
                                <AppRoutes/>
                            </HashRouter>
                        </CapabilitiesProvider>
                    </ThemeProvider>
                </SnackbarProvider>
            </QueryClientProvider>
        </ErrorBoundary>
    );
};

export default App;
