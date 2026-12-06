import { Capability } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { SnackbarProvider } from "notistack";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { Toast } from "../../../components";
import { CapabilitiesProvider } from "../../../shell/CapabilitiesProvider";

// What each mocked client function resolves with; fetches not listed here answer like a toggle capability
export const responses: Record<string, unknown> = {};

export const defaultResponses = (): Record<string, unknown> => {
    return {
        fetchCarpetSensorModeProperties: {supportedModes: ["off", "detach", "avoid", "lift"]},
        fetchCarpetSensorMode: "avoid",
        fetchAutoEmptyDockAutoEmptyIntervalProperties: {supportedIntervals: ["off", "infrequent", "normal", "frequent"]},
        fetchAutoEmptyDockAutoEmptyInterval: "normal",
        fetchAutoEmptyDockAutoEmptyDurationControlProperties: {supportedDurations: ["long", "auto", "short", "medium"]},
        fetchAutoEmptyDockAutoEmptyDuration: "auto",
        fetchMopDockMopWashTemperatureProperties: {supportedTemperatures: ["hot", "cold", "warm"]},
        fetchMopDockMopWashTemperature: "warm",
        fetchCleanRouteControlProperties: {supportedRoutes: ["deep", "quick", "normal"], mopOnly: [], oneTime: []},
        fetchCleanRoute: "normal",
        fetchMopDockMopDryingTimeControlProperties: {supportedDurations: ["3h", "2h", "4h"]},
        fetchMopDockMopDryingTime: "3h",
        fetchSpeakerVolumeState: {volume: 60},
        fetchVoicePackManagementState: {currentLanguage: "EN", operationStatus: {type: "idle"}},
        fetchDoNotDisturbConfiguration: {enabled: true, start: {hour: 22, minute: 0}, end: {hour: 8, minute: 30}},
        fetchQuirks: [],
    };
};

export const resetResponses = (): void => {
    for (const key of Object.keys(responses)) {
        delete responses[key];
    }
    Object.assign(responses, defaultResponses());
};

export const mockClient = (original: Record<string, unknown>): Record<string, unknown> => {
    const mocked: Record<string, unknown> = {...original};

    for (const [name, value] of Object.entries(original)) {
        if (typeof value === "function" && /^(fetch|send)/.test(name)) {
            mocked[name] = vi.fn(async () => {
                if (name in responses) {
                    return responses[name];
                }

                return name.startsWith("fetch") ? {enabled: false} : undefined;
            });
        }
    }

    return mocked;
};

export const toastComponents = {
    default: Toast,
    success: Toast,
    error: Toast,
    warning: Toast,
    info: Toast,
};

export const renderWithApi = (element: React.ReactElement, capabilities: Capability[]): QueryClient => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
    queryClient.setQueryData(["capabilities"], capabilities);

    render(
        <QueryClientProvider client={queryClient}>
            <SnackbarProvider maxSnack={3} Components={toastComponents}>
                <CapabilitiesProvider>
                    <MemoryRouter>
                        {element}
                    </MemoryRouter>
                </CapabilitiesProvider>
            </SnackbarProvider>
        </QueryClientProvider>
    );

    return queryClient;
};
