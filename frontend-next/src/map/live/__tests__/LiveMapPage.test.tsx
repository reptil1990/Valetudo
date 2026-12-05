import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    useCleanSegmentsMutation,
    useCleanZonesMutation,
    useGoToMutation,
    useMapSegmentationPropertiesQuery,
    useRobotMapQuery,
    useRobotStatusQuery,
    useZonePropertiesQuery,
} from "@api/hooks";
import type { RawMapData } from "@api/RawMapData";
import { Capability } from "@api/types";
import ClientStructure from "@classic/map/structures/client_structures/ClientStructure";
import GoToTargetClientStructure from "@classic/map/structures/client_structures/GoToTargetClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import fixtureMap from "../../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import type { MapEngine, MapEngineEvents } from "../../engine/MapEngine";
import ObstacleMapStructure from "../../engine/ObstacleMapStructure";
import { CapabilitiesProvider } from "../../../shell/CapabilitiesProvider";
import LiveMapPage from "../../LiveMapPage";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useCleanSegmentsMutation: vi.fn(),
        useCleanZonesMutation: vi.fn(),
        useGoToMutation: vi.fn(),
        useMapSegmentationPropertiesQuery: vi.fn(),
        useRobotMapQuery: vi.fn(),
        useRobotStatusQuery: vi.fn(),
        useZonePropertiesQuery: vi.fn(),
    };
});

type Listeners = { [E in keyof MapEngineEvents]: Set<MapEngineEvents[E]> };

// Stands in for the canvas engine: keeps selection and client structures, converts coordinates by a factor of 5
class FakeEngine {
    readonly listeners: Listeners = {
        "tap-segment": new Set(),
        "tap-structure": new Set(),
        "tap-map": new Set(),
        "change": new Set(),
    };
    selected: string[] = [];
    structures: ClientStructure[] = [];

    readonly setSelectedSegments = vi.fn((ids: string[], _showOrder: boolean) => {
        this.selected = [...ids];
    });
    readonly setInteractionMode = vi.fn();
    readonly fit = vi.fn();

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

    addClientStructure(structure: ClientStructure): void {
        this.structures.push(structure);
        this.notify();
    }

    removeClientStructure(structure: ClientStructure): void {
        this.structures = this.structures.filter(s => {
            return s !== structure;
        });
        this.notify();
    }

    getClientStructures(): ClientStructure[] {
        return [...this.structures];
    }

    clearClientStructures(): void {
        if (this.structures.length > 0) {
            this.structures = [];
            this.notify();
        }
    }

    getViewportCenter(): PointCoordinates {
        return {x: 100, y: 100};
    }

    convertPixelCoordinatesToCMSpace(point: PointCoordinates): PointCoordinates {
        return {x: point.x * 5, y: point.y * 5};
    }

    private notify(): void {
        [...this.listeners.change].forEach(callback => {
            callback();
        });
    }
}

let engine: FakeEngine;

vi.mock("../../InteractiveMap", async () => {
    const react = await import("react");

    const FakeInteractiveMap = ({onReady}: { onReady?: (engine: MapEngine) => void }) => {
        react.useEffect(() => {
            onReady?.(engine as unknown as MapEngine);
        }, [onReady]);

        return <div data-testid="interactive-map"/>;
    };

    return {default: FakeInteractiveMap, InteractiveMap: FakeInteractiveMap};
});

const ALL_MODES = [Capability.MapSegmentation, Capability.ZoneCleaning, Capability.GoToLocation];

interface Fixture {
    capabilities?: Capability[];
    status?: string;
    segmentation?: { iterationMax: number, customOrderSupport: boolean };
    zones?: { zoneMax: number, iterationMax: number };
}

const segmentMutate = vi.fn();
const zoneMutate = vi.fn();
const goToMutate = vi.fn();
let segmentOptions: { onSuccess?: () => void } | undefined;

const queryResult = (data: unknown): never => {
    return {data: data, isPending: data === undefined, isError: false, refetch: vi.fn()} as never;
};

// The mutation turns pending when it is sent, like the real one
const pendingMutation = (mutate: (variables: unknown) => void, keepOptions?: (options: never) => void) => {
    return ((options: never) => {
        keepOptions?.(options);
        // eslint-disable-next-line react-hooks/rules-of-hooks
        const [isPending, setPending] = React.useState(false);

        return {
            mutate: (variables: unknown) => {
                mutate(variables);
                setPending(true);
            },
            isPending: isPending,
        };
    }) as never;
};

const renderPage = (fixture: Fixture = {}): void => {
    const segmentation = fixture.segmentation ?? {iterationMax: 3, customOrderSupport: true};
    const zones = fixture.zones ?? {zoneMax: 2, iterationMax: 2};

    vi.mocked(useRobotMapQuery).mockReturnValue(queryResult(fixtureMap as unknown as RawMapData));
    vi.mocked(useRobotStatusQuery).mockImplementation(((select?: (s: unknown) => unknown) => {
        const status = {value: fixture.status ?? "docked", flag: "none"};

        return queryResult(select ? select(status) : status);
    }) as never);
    vi.mocked(useMapSegmentationPropertiesQuery).mockReturnValue(queryResult({
        iterationCount: {min: 1, max: segmentation.iterationMax},
        customOrderSupport: segmentation.customOrderSupport,
    }));
    vi.mocked(useZonePropertiesQuery).mockReturnValue(queryResult({
        zoneCount: {min: 1, max: zones.zoneMax},
        iterationCount: {min: 1, max: zones.iterationMax},
    }));
    vi.mocked(useCleanSegmentsMutation).mockImplementation(pendingMutation(segmentMutate, options => {
        segmentOptions = options;
    }));
    vi.mocked(useCleanZonesMutation).mockImplementation(pendingMutation(zoneMutate));
    vi.mocked(useGoToMutation).mockImplementation(pendingMutation(goToMutate));

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], fixture.capabilities ?? ALL_MODES);

    render(
        <QueryClientProvider client={queryClient}>
            <CapabilitiesProvider>
                <MemoryRouter initialEntries={["/map"]}>
                    <LiveMapPage/>
                </MemoryRouter>
            </CapabilitiesProvider>
        </QueryClientProvider>
    );
};

const modeButtons = (): string[] => {
    return within(screen.getByRole("group", {name: "Map mode"})).getAllByRole("button").map(b => {
        return b.textContent ?? "";
    });
};

const chooseMode = async (label: string): Promise<void> => {
    await userEvent.click(within(screen.getByRole("group", {name: "Map mode"})).getByRole("button", {name: label}));
};

describe("LiveMapPage", () => {
    beforeEach(() => {
        engine = new FakeEngine();
        segmentMutate.mockReset();
        zoneMutate.mockReset();
        goToMutate.mockReset();
        segmentOptions = undefined;
    });

    it("offers only the modes the robot supports", () => {
        renderPage({capabilities: [Capability.ZoneCleaning, Capability.GoToLocation]});

        expect(modeButtons()).toEqual(["Zones", "Go to"]);
        expect(screen.getByRole("button", {name: "Add zone"})).toBeInTheDocument();
    });

    it("offers all three modes in the classic order", () => {
        renderPage();

        expect(modeButtons()).toEqual(["Rooms", "Zones", "Go to"]);
    });

    it("hides the mode switcher and the actions when no mode is supported", () => {
        renderPage({capabilities: []});

        expect(screen.getByTestId("interactive-map")).toBeInTheDocument();
        expect(screen.queryByRole("group", {name: "Map mode"})).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /Clean|Go$/})).not.toBeInTheDocument();
    });

    it("cleans the selected rooms with the classic payload", async () => {
        renderPage();

        expect(screen.getByRole("button", {name: "Select rooms"})).toBeDisabled();

        engine.emit("tap-segment", "3");
        expect(screen.getByRole("button", {name: "Clean 1 room"})).toBeEnabled();

        engine.emit("tap-segment", "1");
        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith(["3", "1"], true);

        await userEvent.click(screen.getByRole("button", {name: "Clean 2 rooms"}));

        expect(segmentMutate).toHaveBeenCalledTimes(1);
        expect(segmentMutate).toHaveBeenCalledWith({segment_ids: ["3", "1"], iterations: 1, customOrder: true});
    });

    it("toggles a room off when it is tapped again", () => {
        renderPage();

        engine.emit("tap-segment", "3");
        engine.emit("tap-segment", "1");
        engine.emit("tap-segment", "3");

        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith(["1"], true);
        expect(screen.getByRole("button", {name: "Clean 1 room"})).toBeEnabled();
    });

    it("does not number the rooms when the robot ignores the order", () => {
        renderPage({segmentation: {iterationMax: 1, customOrderSupport: false}});

        engine.emit("tap-segment", "2");

        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith(["2"], false);
        expect(screen.queryByRole("button", {name: /Iterations/})).not.toBeInTheDocument();
    });

    it("cycles the iterations up to the capability maximum", async () => {
        renderPage({segmentation: {iterationMax: 3, customOrderSupport: true}});

        const stepper = screen.getByRole("button", {name: /Iterations/});
        expect(stepper).toHaveTextContent("1×");
        await userEvent.click(stepper);
        expect(stepper).toHaveTextContent("2×");
        await userEvent.click(stepper);
        expect(stepper).toHaveTextContent("3×");

        engine.emit("tap-segment", "2");
        await userEvent.click(screen.getByRole("button", {name: "Clean 1 room"}));
        expect(segmentMutate).toHaveBeenCalledWith({segment_ids: ["2"], iterations: 3, customOrder: true});

        await userEvent.click(stepper);
        expect(stepper).toHaveTextContent("1×");
    });

    it("disables the start button while the command is pending", async () => {
        renderPage();

        engine.emit("tap-segment", "3");
        engine.emit("tap-segment", "1");
        const button = screen.getByRole("button", {name: "Clean 2 rooms"});

        await userEvent.click(button);
        expect(button).toBeDisabled();
        await userEvent.click(button);

        expect(segmentMutate).toHaveBeenCalledTimes(1);
    });

    it("clears the selection once the cleanup started", () => {
        renderPage();

        engine.emit("tap-segment", "3");
        act(() => {
            segmentOptions?.onSuccess?.();
        });

        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith([], true);
        expect(screen.getByRole("button", {name: "Select rooms"})).toBeDisabled();
    });

    it("does not start while the robot is busy", async () => {
        renderPage({status: "cleaning"});

        engine.emit("tap-segment", "3");
        const button = screen.getByRole("button", {name: "Clean 1 room"});

        expect(button).toBeDisabled();
        expect(screen.getByText("Cannot start room cleaning while the robot is busy")).toBeInTheDocument();
        await userEvent.click(button);
        expect(segmentMutate).not.toHaveBeenCalled();
    });

    it("clears the room selection", async () => {
        renderPage();

        engine.emit("tap-segment", "3");
        await userEvent.click(screen.getByRole("button", {name: "Clear"}));

        expect(engine.setSelectedSegments).toHaveBeenLastCalledWith([], true);
        expect(screen.queryByRole("button", {name: "Clear"})).not.toBeInTheDocument();
    });

    it("caps the zone count at the capability maximum", async () => {
        renderPage({zones: {zoneMax: 2, iterationMax: 1}});
        await chooseMode("Zones");

        expect(engine.setInteractionMode).toHaveBeenLastCalledWith("structures");
        const add = screen.getByRole("button", {name: "Add zone"});
        await userEvent.click(add);
        await userEvent.click(add);

        expect(add).toBeDisabled();
        await userEvent.click(add);
        expect(engine.structures).toHaveLength(2);
        expect(screen.queryByRole("button", {name: /Iterations/})).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", {name: "Clean 2 zones"}));

        const zone = {
            points: {
                pA: {x: 425, y: 425},
                pB: {x: 575, y: 425},
                pC: {x: 575, y: 575},
                pD: {x: 425, y: 575},
            },
        };
        expect(zoneMutate).toHaveBeenCalledWith({zones: [zone, zone], iterations: 1});
    });

    it("labels a single zone in the singular and clears the zones", async () => {
        renderPage();
        await chooseMode("Zones");

        expect(screen.getByRole("button", {name: "Add a zone first"})).toBeDisabled();

        await userEvent.click(screen.getByRole("button", {name: "Add zone"}));
        expect(screen.getByRole("button", {name: "Clean 1 zone"})).toBeEnabled();

        await userEvent.click(screen.getByRole("button", {name: "Clear"}));
        expect(engine.structures).toHaveLength(0);
        expect(screen.getByRole("button", {name: "Add a zone first"})).toBeDisabled();
    });

    it("sends the map coordinates of the go-to target", async () => {
        renderPage();
        await chooseMode("Go to");

        expect(engine.setInteractionMode).toHaveBeenLastCalledWith("view");
        const go = screen.getByRole("button", {name: "Go"});
        expect(go).toBeDisabled();

        engine.emit("tap-map", {x: 10, y: 10});
        engine.emit("tap-map", {x: 40, y: 60});

        expect(engine.structures).toHaveLength(1);
        expect(engine.structures[0]).toBeInstanceOf(GoToTargetClientStructure);

        await userEvent.click(go);
        expect(goToMutate).toHaveBeenCalledWith({x: 200, y: 300});
    });

    it("ignores taps on rooms outside the rooms mode", async () => {
        renderPage();
        await chooseMode("Go to");

        engine.emit("tap-segment", "3");

        expect(engine.selected).toEqual([]);
    });

    it("starts a new selection when the mode changes and remembers the mode", async () => {
        renderPage();

        engine.emit("tap-segment", "3");
        await chooseMode("Zones");

        expect(engine.selected).toEqual([]);
        expect(window.localStorage.getItem("live-map-mode")).toBe("zones");

        await userEvent.click(screen.getByRole("button", {name: "Add zone"}));
        await chooseMode("Go to");
        expect(engine.structures).toHaveLength(0);
    });

    it("opens in the mode used last if the robot still supports it", () => {
        window.localStorage.setItem("live-map-mode", "goto");
        renderPage();

        expect(screen.getByRole("button", {name: "Go to", pressed: true})).toBeInTheDocument();
    });

    it("falls back to the first mode when the stored one is not supported", () => {
        window.localStorage.setItem("live-map-mode", "segments");
        renderPage({capabilities: [Capability.ZoneCleaning, Capability.GoToLocation]});

        expect(screen.getByRole("button", {name: "Zones", pressed: true})).toBeInTheDocument();
    });

    it.each(["Rooms", "Zones", "Go to"])("shows the details of a tapped obstacle in the %s mode", async mode => {
        renderPage();
        await chooseMode(mode);

        engine.emit("tap-structure", new ObstacleMapStructure(10, 10, "Pedestal (75%)", "abc"));

        const sheet = screen.getByRole("dialog", {name: "Obstacle"});
        expect(within(sheet).getByText("Pedestal")).toBeInTheDocument();
        expect(within(sheet).getByText("75%")).toBeInTheDocument();

        await userEvent.click(within(sheet).getByRole("button", {name: "Close"}));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("opens no details for other structures", () => {
        renderPage();

        engine.emit("tap-structure", new GoToTargetClientStructure(10, 10));

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("fits the map and links back home", async () => {
        renderPage();

        await userEvent.click(screen.getByRole("button", {name: "Fit map to view"}));

        expect(engine.fit).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("link", {name: "Back to home"})).toHaveAttribute("href", "/");
    });
});
