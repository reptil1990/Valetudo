import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    useCleanSegmentsMutation,
    useMapSegmentationPropertiesQuery,
    useRobotMapQuery,
    useRobotStatusQuery,
} from "@api/hooks";
import { RawMapData, RawMapLayerType } from "@api/RawMapData";
import { Capability } from "@api/types";
import fixtureMap from "../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import type { MapEngine, MapEngineEvents } from "../../map/engine/MapEngine";
import { CapabilitiesProvider } from "../../shell/CapabilitiesProvider";
import { MapTile } from "../MapTile";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useCleanSegmentsMutation: vi.fn(),
        useMapSegmentationPropertiesQuery: vi.fn(),
        useRobotMapQuery: vi.fn(),
        useRobotStatusQuery: vi.fn(),
    };
});

vi.mock("../../map/MapView", () => {
    return {
        default: ({interactive}: { interactive?: boolean }) => {
            return <div data-testid="map-view" data-interactive={interactive ? "true" : "false"}/>;
        },
    };
});

type Listeners = { [E in keyof MapEngineEvents]: Set<MapEngineEvents[E]> };

// Stands in for the canvas engine, like in the live map tests
class FakeEngine {
    readonly listeners: Listeners = {
        "tap-segment": new Set(),
        "tap-structure": new Set(),
        "tap-map": new Set(),
        "change": new Set(),
    };
    selected: string[] = [];

    readonly setSelectedSegments = vi.fn((ids: string[], _showOrder: boolean) => {
        this.selected = [...ids];
    });

    on<E extends keyof MapEngineEvents>(event: E, callback: MapEngineEvents[E]): () => void {
        const set = this.listeners[event] as Set<MapEngineEvents[E]>;
        set.add(callback);

        return () => {
            set.delete(callback);
        };
    }

    emit<E extends keyof MapEngineEvents>(event: E, ...args: Parameters<MapEngineEvents[E]>): void {
        act(() => {
            [...this.listeners[event]].forEach(callback => {
                (callback as (...a: Parameters<MapEngineEvents[E]>) => void)(...args);
            });
        });
    }

    getSelectedSegments(): string[] {
        return [...this.selected];
    }
}

let engine: FakeEngine;

vi.mock("../../map/InteractiveMap", async () => {
    const react = await import("react");

    const FakeInteractiveMap = ({onReady, tapOnly}: { onReady?: (engine: MapEngine) => void, tapOnly?: boolean }) => {
        react.useEffect(() => {
            onReady?.(engine as unknown as MapEngine);
        }, [onReady]);

        return <div data-testid="interactive-map" data-tap-only={tapOnly ? "true" : "false"}/>;
    };

    return {default: FakeInteractiveMap, InteractiveMap: FakeInteractiveMap};
});

interface Fixture {
    capabilities?: Capability[];
    status?: string;
    desktop?: boolean;
}

const segmentMutate = vi.fn();
let segmentOptions: { onSuccess?: () => void } | undefined;
let currentMap: RawMapData;

const queryResult = (data: unknown): never => {
    return {data: data, isPending: data === undefined, isError: false, refetch: vi.fn()} as never;
};

const renderTile = (fixture: Fixture = {}) => {
    vi.mocked(useRobotMapQuery).mockImplementation((() => {
        return queryResult(currentMap);
    }) as never);
    vi.mocked(useRobotStatusQuery).mockImplementation(((select?: (s: unknown) => unknown) => {
        const status = {value: fixture.status ?? "docked", flag: "none"};

        return queryResult(select ? select(status) : status);
    }) as never);
    vi.mocked(useMapSegmentationPropertiesQuery).mockReturnValue(queryResult({
        iterationCount: {min: 1, max: 3},
        customOrderSupport: true,
    }));
    vi.mocked(useCleanSegmentsMutation).mockImplementation(((options: never) => {
        segmentOptions = options;

        return {mutate: segmentMutate, isPending: false};
    }) as never);

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], fixture.capabilities ?? [Capability.BasicControl, Capability.MapSegmentation]);

    // A new element each time, so that a rerender renders the tile again
    const ui = () => (
        <QueryClientProvider client={queryClient}>
            <CapabilitiesProvider>
                <MemoryRouter>
                    <MapTile desktop={fixture.desktop ?? false}/>
                </MemoryRouter>
            </CapabilitiesProvider>
        </QueryClientProvider>
    );
    const result = render(ui());

    return {
        rerender: () => {
            result.rerender(ui());
        },
    };
};

const actions = (): HTMLElement => {
    return screen.getByRole("group", {name: "Map actions"});
};

describe.each([
    ["phone", false],
    ["desktop", true],
])("MapTile room selection on %s", (_name, desktop) => {
    beforeEach(() => {
        engine = new FakeEngine();
        segmentMutate.mockReset();
        segmentOptions = undefined;
        currentMap = fixtureMap as unknown as RawMapData;
    });

    it("selects tapped rooms in order and cleans them with the live map's request", async () => {
        renderTile({desktop: desktop});

        expect(screen.queryByRole("group", {name: "Map actions"})).not.toBeInTheDocument();

        engine.emit("tap-segment", "3");
        expect(within(actions()).getByRole("button", {name: "Clean 1 room"})).toBeEnabled();
        // The compact phone row leaves the API request to the start button's long press
        expect(within(actions()).queryByRole("button", {name: "Show API request"}) !== null).toBe(desktop);

        engine.emit("tap-segment", "1");
        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith(["3", "1"], true);

        await userEvent.click(within(actions()).getByRole("button", {name: /Iterations/}));
        await userEvent.click(within(actions()).getByRole("button", {name: "Clean 2 rooms"}));

        expect(segmentMutate).toHaveBeenCalledTimes(1);
        expect(segmentMutate).toHaveBeenCalledWith({segment_ids: ["3", "1"], iterations: 2, customOrder: true});

        act(() => {
            segmentOptions?.onSuccess?.();
        });

        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith([], true);
        expect(screen.queryByRole("group", {name: "Map actions"})).not.toBeInTheDocument();
    });

    it("toggles a room off when it is tapped again and clears the selection", async () => {
        renderTile({desktop: desktop});

        engine.emit("tap-segment", "3");
        engine.emit("tap-segment", "1");
        engine.emit("tap-segment", "3");
        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith(["1"], true);
        expect(within(actions()).getByRole("button", {name: "Clean 1 room"})).toBeInTheDocument();

        await userEvent.click(within(actions()).getByRole("button", {name: "Clear"}));

        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith([], true);
        expect(screen.queryByRole("group", {name: "Map actions"})).not.toBeInTheDocument();
    });

    it("does not start while the robot is busy", async () => {
        renderTile({desktop: desktop, status: "cleaning"});

        engine.emit("tap-segment", "3");
        const button = within(actions()).getByRole("button", {name: "Clean 1 room"});

        expect(button).toBeDisabled();
        expect(screen.getByText("Cannot start room cleaning while the robot is busy")).toBeInTheDocument();
        await userEvent.click(button);
        expect(segmentMutate).not.toHaveBeenCalled();
    });

    it("drops a selected room that disappeared from the map", () => {
        const {rerender} = renderTile({desktop: desktop});

        engine.emit("tap-segment", "3");
        engine.emit("tap-segment", "1");

        currentMap = {
            ...currentMap,
            layers: currentMap.layers.filter(l => {
                return l.type !== RawMapLayerType.Segment || l.metaData.segmentId !== "3";
            }),
        };
        rerender();

        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith(["1"], true);
        expect(within(actions()).getByRole("button", {name: "Clean 1 room"})).toBeInTheDocument();
    });

    it("keeps the way to the live map", () => {
        renderTile({desktop: desktop});

        const map = screen.getByTestId("interactive-map");
        expect(map.closest("a")).toBeNull();
        expect(map).toHaveAttribute("data-tap-only", desktop ? "false" : "true");
        expect(screen.getByRole("link", {name: "Open map"})).toHaveAttribute("href", "/map");
    });
});

describe("MapTile without room cleaning", () => {
    beforeEach(() => {
        engine = new FakeEngine();
        currentMap = fixtureMap as unknown as RawMapData;
    });

    it("stays one link to the live map on phones", () => {
        renderTile({capabilities: [Capability.BasicControl]});

        const link = screen.getByRole("link", {name: "Open map"});
        expect(link).toHaveAttribute("href", "/map");
        expect(within(link).getByTestId("map-view")).toHaveAttribute("data-interactive", "false");
        expect(screen.queryByTestId("interactive-map")).not.toBeInTheDocument();
    });

    it("stays a plain interactive map on desktop", () => {
        renderTile({capabilities: [Capability.BasicControl], desktop: true});

        expect(screen.getByTestId("map-view")).toHaveAttribute("data-interactive", "true");
        expect(screen.getByRole("link", {name: "Open map"})).toHaveAttribute("href", "/map");
        expect(screen.queryByTestId("interactive-map")).not.toBeInTheDocument();
    });
});
