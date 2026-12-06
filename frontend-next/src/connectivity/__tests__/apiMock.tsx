import { Capability } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { SnackbarProvider } from "notistack";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi } from "vitest";
import { Toast } from "../../components";
import { CapabilitiesProvider } from "../../shell/CapabilitiesProvider";
import { GuardedNavLink, NavigationGuardProvider } from "../../shell/NavigationGuard";

// What each mocked client function resolves with
export const responses: Record<string, unknown> = {};

export const resetResponses = (initial: Record<string, unknown>): void => {
    for (const key of Object.keys(responses)) {
        delete responses[key];
    }
    Object.assign(responses, initial);
};

export const mockClient = (original: Record<string, unknown>): Record<string, unknown> => {
    const mocked: Record<string, unknown> = {...original};

    for (const [name, value] of Object.entries(original)) {
        if (typeof value === "function" && /^(fetch|send)/.test(name)) {
            mocked[name] = vi.fn(async () => {
                const response = responses[name];

                return typeof response === "function" ? response() : response;
            });
        }
    }

    return mocked;
};

const toastComponents = {
    default: Toast,
    success: Toast,
    error: Toast,
    warning: Toast,
    info: Toast,
};

// Renders the page at "/page" inside the shell's navigation guard, next to a guarded link to "/elsewhere"
export const renderWithApi = (element: React.ReactElement, capabilities: Capability[] = []): QueryClient => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    queryClient.setQueryData(["capabilities"], capabilities);

    render(
        <QueryClientProvider client={queryClient}>
            <SnackbarProvider maxSnack={3} Components={toastComponents}>
                <CapabilitiesProvider>
                    <MemoryRouter initialEntries={["/page"]}>
                        <NavigationGuardProvider>
                            <GuardedNavLink to="/elsewhere">Elsewhere</GuardedNavLink>
                            <Routes>
                                <Route path="/page" element={element}/>
                                <Route path="/elsewhere" element={<p>Somewhere else</p>}/>
                                <Route path="/options/connectivity/*" element={<p>Subpage</p>}/>
                            </Routes>
                        </NavigationGuardProvider>
                    </MemoryRouter>
                </CapabilitiesProvider>
            </SnackbarProvider>
        </QueryClientProvider>
    );

    return queryClient;
};
