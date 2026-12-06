import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDuststreamingConfigurationQuery, useDuststreamingPropertiesQuery, useRobotMapQuery } from "@api/hooks";
import type { RawMapData } from "@api/RawMapData";
import { Capability } from "@api/types";
import type { MapEngine } from "../../map/engine/MapEngine";
import { CapabilitiesProvider } from "../../shell/CapabilitiesProvider";
import { mockMatchMedia } from "../../test/matchMedia";
import SpectatorMapPage from "../SpectatorMapPage";
import { fakeMap, FakeEngine } from "./fakeMap";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useRobotMapQuery: vi.fn(),
        useDuststreamingConfigurationQuery: vi.fn(),
        useDuststreamingPropertiesQuery: vi.fn(),
    };
});

vi.mock("../../map/InteractiveMap", async () => {
    const react = await import("react");
    const {fakeMap: shared, asEngine: cast} = await import("./fakeMap");

    const FakeInteractiveMap = ({onReady}: { onReady?: (engine: MapEngine) => void }) => {
        react.useEffect(() => {
            onReady?.(cast(shared.engine));
        }, [onReady]);

        return <div data-testid="interactive-map"/>;
    };

    return {default: FakeInteractiveMap, InteractiveMap: FakeInteractiveMap};
});

const MAP = {metaData: {version: 2}, size: {x: 100, y: 100}, pixelSize: 5, layers: [], entities: []} as unknown as RawMapData;

interface Fixture {
    capabilities?: Capability[];
    /** undefined: still loading */
    streamingEnabled?: boolean;
    map?: RawMapData;
}

const queryResult = (data: unknown): never => {
    return {data: data, isPending: data === undefined, isError: false, refetch: vi.fn()} as never;
};

const renderPage = async (fixture: Fixture = {}): Promise<void> => {
    vi.mocked(useRobotMapQuery).mockReturnValue(queryResult("map" in fixture ? fixture.map : MAP));
    vi.mocked(useDuststreamingConfigurationQuery).mockReturnValue(queryResult(
        fixture.streamingEnabled === undefined ? undefined : {enabled: fixture.streamingEnabled}
    ));
    vi.mocked(useDuststreamingPropertiesQuery).mockReturnValue(queryResult({width: 640, height: 480, duststreamerInstalled: false}));

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], fixture.capabilities ?? [Capability.Duststreaming]);

    await act(async () => {
        render(
            <QueryClientProvider client={queryClient}>
                <CapabilitiesProvider>
                    <MemoryRouter initialEntries={["/options/map/spectator"]}>
                        <Routes>
                            <Route path="/" element={<p>Home</p>}/>
                            <Route path="/options/map/spectator" element={<SpectatorMapPage/>}/>
                        </Routes>
                    </MemoryRouter>
                </CapabilitiesProvider>
            </QueryClientProvider>
        );
    });
};

const camera = (): HTMLElement => {
    return screen.getByRole("button", {name: "Camera"});
};

describe("SpectatorMapPage", () => {
    beforeEach(() => {
        fakeMap.engine = new FakeEngine();
    });

    it("leaves for the home page without dust streaming", async () => {
        await renderPage({capabilities: [], streamingEnabled: true});

        expect(screen.getByText("Home")).toBeInTheDocument();
    });

    it("leaves for the home page while dust streaming is disabled", async () => {
        await renderPage({streamingEnabled: false});

        expect(screen.getByText("Home")).toBeInTheDocument();
    });

    it("shows only the map, without controls, while the streaming configuration loads", async () => {
        await renderPage({streamingEnabled: undefined});

        expect(screen.getByRole("heading", {name: "Spectator map", level: 1})).toBeInTheDocument();
        expect(screen.getByTestId("interactive-map")).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(fakeMap.engine.subscribed).toEqual([]);
    });

    it("overlays the camera and cycles its size on click like the classic page", async () => {
        await renderPage({streamingEnabled: true});

        expect(screen.getByTestId("interactive-map")).toBeInTheDocument();
        expect(screen.getByRole("img", {name: "Camera stream unavailable"})).toBeInTheDocument();
        expect(camera()).toHaveAttribute("data-size", "small");

        const sizes: string[] = [];
        for (let i = 0; i < 5; i++) {
            await userEvent.click(camera());
            await act(async () => {
                await new Promise(resolve => {
                    setTimeout(resolve, 80);
                });
            });
            sizes.push(camera().getAttribute("data-size") ?? "");
        }

        expect(sizes).toEqual(["medium", "large", "xlarge", "fullscreen", "small"]);
    });

    it("leaves the full-screen camera with Escape", async () => {
        await renderPage({streamingEnabled: true});

        for (let i = 0; i < 4; i++) {
            await userEvent.click(camera());
            await act(async () => {
                await new Promise(resolve => {
                    setTimeout(resolve, 80);
                });
            });
        }
        expect(camera()).toHaveAttribute("data-size", "fullscreen");

        fireEvent.keyDown(window, {key: "Escape"});

        expect(camera()).toHaveAttribute("data-size", "small");
    });

    it("puts the camera below the map on tall portrait screens", async () => {
        mockMatchMedia({"(max-aspect-ratio: 3/5)": true});
        await renderPage({streamingEnabled: true});

        expect(screen.getByTestId("spectator-layout")).toHaveAttribute("data-layout", "split");
        expect(screen.queryByRole("button", {name: "Camera"})).not.toBeInTheDocument();
        expect(screen.getByRole("img", {name: "Camera stream unavailable"})).toBeInTheDocument();
    });

    it("shows a placeholder while the map loads", async () => {
        await renderPage({streamingEnabled: true, map: undefined});

        expect(screen.queryByTestId("interactive-map")).not.toBeInTheDocument();
        expect(screen.getByTestId("spectator-layout")).toHaveAttribute("aria-busy", "true");
    });
});
