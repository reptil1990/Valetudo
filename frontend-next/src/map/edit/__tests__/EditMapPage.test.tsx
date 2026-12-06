import { RawMapData, RawMapEntity, RawMapEntityType, RawMapLayer, RawMapLayerType } from "@api/RawMapData";
import { preprocessMap } from "@api/mapUtils";
import { Capability, GlassLine, ValetudoMapAnnotationType, ValetudoRestrictedZoneType } from "@api/types";
import ClientStructure from "@classic/map/structures/client_structures/ClientStructure";
import NoGoAreaClientStructure from "@classic/map/structures/client_structures/NoGoAreaClientStructure";
import VirtualWallClientStructure from "@classic/map/structures/client_structures/VirtualWallClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    useCombinedVirtualRestrictionsMutation,
    useCombinedVirtualRestrictionsPropertiesQuery,
    useGlassLinesMutation,
    useGlassLinesQuery,
    useJoinSegmentsMutation,
    useMapAnnotationsMutation,
    useMapAnnotationsPropertiesQuery,
    useMapSegmentMaterialControlPropertiesQuery,
    useRenameSegmentMutation,
    useRobotMapQuery,
    useRobotStatusQuery,
    useSetSegmentMaterialMutation,
    useSplitSegmentMutation,
    useUnfilteredMapQuery,
} from "@api/hooks";
import fixtureMap from "../../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import { CapabilitiesProvider } from "../../../shell/CapabilitiesProvider";
import { NavigationGuardProvider } from "../../../shell/NavigationGuard";
import { TabBar } from "../../../shell/TabBar";
import { stubDOMGeometry } from "../../../test/domGeometry";
import { mockMatchMedia } from "../../../test/matchMedia";
import EditMapPage from "../../EditMapPage";
import GlassLineClientStructure from "../../glass/GlassLineClientStructure";
import type { GlassPreviewOverlay } from "../../glass/GlassPreviewOverlay";
import { NOT_CLOSED_TEXT } from "../GlassLineActions";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useCombinedVirtualRestrictionsMutation: vi.fn(),
        useCombinedVirtualRestrictionsPropertiesQuery: vi.fn(),
        useGlassLinesMutation: vi.fn(),
        useGlassLinesQuery: vi.fn(),
        useJoinSegmentsMutation: vi.fn(),
        useMapAnnotationsMutation: vi.fn(),
        useMapAnnotationsPropertiesQuery: vi.fn(),
        useMapSegmentMaterialControlPropertiesQuery: vi.fn(),
        useRenameSegmentMutation: vi.fn(),
        useRobotMapQuery: vi.fn(),
        useRobotStatusQuery: vi.fn(),
        useSetSegmentMaterialMutation: vi.fn(),
        useSplitSegmentMutation: vi.fn(),
        useUnfilteredMapQuery: vi.fn(),
    };
});

type Listener = (...args: unknown[]) => void;

// Stands in for the canvas engine: structures live in a list, conversions scale by the 5 cm pixel size
class FakeEngine {
    listeners = new Map<string, Set<Listener>>();
    structures: ClientStructure[] = [];
    selected: string[] = [];
    interactionMode = "view";
    overlay: GlassPreviewOverlay | undefined;

    setOverlay(overlay: GlassPreviewOverlay | undefined): void {
        this.overlay = overlay;
    }

    redraw(): void {
        /* drawing only */
    }

    on(event: string, callback: Listener): () => void {
        const set = this.listeners.get(event) ?? new Set<Listener>();
        this.listeners.set(event, set);
        set.add(callback);

        return () => {
            set.delete(callback);
        };
    }

    emit(event: string, ...args: unknown[]): void {
        [...(this.listeners.get(event) ?? [])].forEach(callback => {
            callback(...args);
        });
    }

    setSelectedSegments(ids: string[]): void {
        this.selected = [...ids];
    }

    getSelectedSegments(): string[] {
        return [...this.selected];
    }

    setInteractionMode(mode: string): void {
        this.interactionMode = mode;
    }

    setMapContent(): void {
        /* drawing only */
    }

    fit(): void {
        /* drawing only */
    }

    addClientStructure(structure: ClientStructure): void {
        this.structures.push(structure);
        this.emit("change");
    }

    removeClientStructure(structure: ClientStructure): void {
        this.structures = this.structures.filter(s => s !== structure);
        this.emit("change");
    }

    getClientStructures(): ClientStructure[] {
        return [...this.structures];
    }

    clearClientStructures(): void {
        if (this.structures.length > 0) {
            this.structures = [];
            this.emit("change");
        }
    }

    getViewportCenter(): PointCoordinates {
        return {x: 100, y: 100};
    }

    convertPixelCoordinatesToCMSpace(p: PointCoordinates): PointCoordinates {
        return {x: p.x * 5, y: p.y * 5};
    }

    convertCMCoordinatesToPixelSpace(p: PointCoordinates): PointCoordinates {
        return {x: Math.floor(p.x / 5), y: Math.floor(p.y / 5)};
    }
}

const holder = vi.hoisted(() => {
    return {engine: undefined as unknown, rawMap: undefined as unknown};
});

vi.mock("../../InteractiveMap", async () => {
    const {useEffect} = await import("react");

    const FakeInteractiveMap = ({rawMap, onReady}: { rawMap: unknown, onReady?: (engine: unknown) => void }) => {
        holder.rawMap = rawMap;

        useEffect(() => {
            onReady?.(holder.engine);
        }, []); // eslint-disable-line react-hooks/exhaustive-deps

        return <div data-testid="map"/>;
    };

    return {default: FakeInteractiveMap, InteractiveMap: FakeInteractiveMap};
});

const ALL_EDIT_CAPABILITIES = [
    Capability.MapSegmentEdit,
    Capability.MapSegmentRename,
    Capability.CombinedVirtualRestrictions,
    Capability.MapAnnotations,
];

const entity = (type: RawMapEntityType, points: number[]): RawMapEntity => {
    return {type: type, points: points, metaData: {}} as RawMapEntity;
};

const baseMap = preprocessMap(JSON.parse(JSON.stringify(fixtureMap)) as RawMapData);
const mapWithRestrictions: RawMapData = {
    ...baseMap,
    entities: [
        ...baseMap.entities,
        entity(RawMapEntityType.VirtualWall, [100, 200, 300, 400]),
        entity(RawMapEntityType.NoGoArea, [1000, 1000, 1100, 1000, 1100, 1100, 1000, 1100]),
        entity(RawMapEntityType.Threshold, [10, 20, 30, 40]),
    ],
};

const queryResult = (data: unknown): never => {
    return {data: data, status: data === undefined ? "pending" : "success", isPending: data === undefined, isError: false, refetch: vi.fn()} as never;
};

const mutations = {
    join: vi.fn(),
    split: vi.fn(),
    rename: vi.fn(),
    material: vi.fn(),
    restrictions: vi.fn(),
    annotations: vi.fn(),
    glass: vi.fn(),
};

const mockMutation = (hook: unknown, mutate: (variables: unknown) => void): void => {
    vi.mocked(hook as typeof useJoinSegmentsMutation).mockImplementation(((options?: { onSuccess?: () => void }) => {
        return {
            mutate: (variables: unknown) => {
                mutate(variables);
                options?.onSuccess?.();
            },
            isPending: false,
        };
    }) as never);
};

// A 40 x 20 px room with the dock and, through a 10 px gap at x = 41, a 20 x 20 px ghost room: 1 m² at 5 cm per pixel
const glassTestMap = ((): RawMapData => {
    const layer = (type: RawMapLayerType, segmentId?: string): RawMapLayer => {
        return {
            type: type,
            pixels: [],
            metaData: {area: 0, segmentId: segmentId},
            dimensions: {x: {min: 0, max: 0, mid: 0, avg: 0}, y: {min: 0, max: 0, mid: 0, avg: 0}, pixelCount: 0},
        };
    };
    const wall = layer(RawMapLayerType.Wall);
    const room = layer(RawMapLayerType.Segment, "1");
    const ghost = layer(RawMapLayerType.Segment, "2");

    for (let y = 0; y <= 21; y++) {
        for (let x = 0; x <= 62; x++) {
            const border = x === 0 || x === 62 || y === 0 || y === 21;
            const divider = x === 41 && (y < 5 || y > 14);
            const target = border || divider ? wall : (x <= 41 ? room : ghost);

            target.pixels.push(x, y);
        }
    }

    return {
        metaData: {version: 2, nonce: "glass"},
        size: {x: 1000, y: 1000},
        pixelSize: 5,
        layers: [wall, room, ghost],
        entities: [entity(RawMapEntityType.ChargerLocation, [100, 50])],
    };
})();

const CLOSING_LINE: GlassLine = {x1: 205, y1: 20, x2: 205, y2: 75};
const SHORT_LINE: GlassLine = {x1: 205, y1: 20, x2: 205, y2: 40};

interface Fixture {
    capabilities?: Capability[];
    status?: string;
    map?: RawMapData;
    glassLines?: GlassLine[];
}

const renderPage = (fixture: Fixture = {}): FakeEngine => {
    const engine = new FakeEngine();
    holder.engine = engine;

    vi.mocked(useRobotMapQuery).mockReturnValue(queryResult(fixture.map ?? mapWithRestrictions));
    vi.mocked(useRobotStatusQuery).mockReturnValue(queryResult({value: fixture.status ?? "docked", flag: "none"}));
    vi.mocked(useCombinedVirtualRestrictionsPropertiesQuery).mockReturnValue(queryResult({
        supportedRestrictedZoneTypes: [ValetudoRestrictedZoneType.Regular, ValetudoRestrictedZoneType.Mop],
    }));
    vi.mocked(useMapAnnotationsPropertiesQuery).mockReturnValue(queryResult({
        supportedAnnotationTypes: [ValetudoMapAnnotationType.Threshold, ValetudoMapAnnotationType.Curtain],
    }));
    vi.mocked(useMapSegmentMaterialControlPropertiesQuery).mockReturnValue(queryResult({supportedMaterials: []}));
    mockMutation(useJoinSegmentsMutation, mutations.join);
    mockMutation(useSplitSegmentMutation, mutations.split);
    mockMutation(useRenameSegmentMutation, mutations.rename);
    mockMutation(useSetSegmentMaterialMutation, mutations.material);
    mockMutation(useCombinedVirtualRestrictionsMutation, mutations.restrictions);
    mockMutation(useMapAnnotationsMutation, mutations.annotations);
    vi.mocked(useGlassLinesQuery).mockReturnValue(queryResult(fixture.glassLines ?? []));
    vi.mocked(useUnfilteredMapQuery).mockReturnValue(queryResult(glassTestMap));
    vi.mocked(useGlassLinesMutation).mockReturnValue({
        mutate: (lines: GlassLine[], options?: { onSuccess?: () => void }) => {
            mutations.glass(lines);
            options?.onSuccess?.();
        },
        isPending: false,
    } as never);

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], fixture.capabilities ?? ALL_EDIT_CAPABILITIES);

    render(
        <QueryClientProvider client={queryClient}>
            <CapabilitiesProvider>
                <MemoryRouter initialEntries={["/more", "/map/edit"]} initialIndex={1}>
                    <NavigationGuardProvider>
                        <Routes>
                            <Route path="/" element={<p>Home page</p>}/>
                            <Route path="/more" element={<p>More page</p>}/>
                            <Route path="/map/edit" element={<EditMapPage/>}/>
                        </Routes>
                        <TabBar/>
                    </NavigationGuardProvider>
                </MemoryRouter>
            </CapabilitiesProvider>
        </QueryClientProvider>
    );

    return engine;
};

const modeSwitcher = (): HTMLElement => screen.getByRole("group", {name: "Edit mode"});
const actionBar = (): HTMLElement => screen.getByRole("toolbar", {name: "Edit actions"});

const tapSegments = (engine: FakeEngine, ...ids: string[]): void => {
    ids.forEach(id => {
        act(() => {
            engine.emit("tap-segment", id);
        });
    });
};

describe("EditMapPage", () => {
    beforeEach(() => {
        stubDOMGeometry();
        Object.values(mutations).forEach(m => m.mockReset());
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("offers only the edit modes the robot supports", () => {
        renderPage({capabilities: [Capability.MapSegmentRename, Capability.CombinedVirtualRestrictions]});

        const switcher = within(modeSwitcher());
        expect(switcher.getByRole("button", {name: "Rooms"})).toBeInTheDocument();
        expect(switcher.getByRole("button", {name: "Restrictions"})).toBeInTheDocument();
        expect(switcher.queryByRole("button", {name: "Annotations"})).not.toBeInTheDocument();
    });

    it("offers mirrors and windows on a robot without any edit capability, even while it is not docked", () => {
        const engine = renderPage({capabilities: [Capability.MapSegmentation], status: "cleaning"});

        expect(screen.getByRole("heading", {name: "Mirrors & windows", level: 1})).toBeInTheDocument();
        expect(screen.queryByRole("group", {name: "Edit mode"})).not.toBeInTheDocument();
        expect(within(actionBar()).getByRole("button", {name: "Add line"})).toBeEnabled();
        expect(engine.interactionMode).toBe("structures");
    });

    it("shows all four modes when everything is supported", () => {
        renderPage();

        expect(within(modeSwitcher()).getAllByRole("button").map(b => b.textContent)).toEqual(["Rooms", "Restrictions", "Annotations", "Mirrors & windows"]);
    });

    it("enables Join only with exactly two selected rooms and sends them in selection order", async () => {
        const user = userEvent.setup();
        const engine = renderPage();

        tapSegments(engine, "3");
        expect(within(actionBar()).getByRole("button", {name: "Join"})).toBeDisabled();

        tapSegments(engine, "1");
        expect(engine.selected).toEqual(["3", "1"]);
        const join = within(actionBar()).getByRole("button", {name: "Join"});
        expect(join).toBeEnabled();

        // A third room cannot be added while two are selected
        tapSegments(engine, "2");
        expect(engine.selected).toEqual(["3", "1"]);

        await user.click(join);
        expect(mutations.join).toHaveBeenCalledWith({segment_a_id: "3", segment_b_id: "1"});
        // The selection is cleared after a successful edit
        expect(engine.selected).toEqual([]);
    });

    it("ignores room taps while the robot is not docked", () => {
        const engine = renderPage({status: "cleaning"});

        tapSegments(engine, "3");

        expect(engine.selected).toEqual([]);
        expect(engine.interactionMode).toBe("view");
        expect(within(actionBar()).getByText("Editing rooms requires the robot to be docked")).toBeInTheDocument();
    });

    it("renames a room with the trimmed name and rejects an empty one", async () => {
        const user = userEvent.setup();
        const engine = renderPage();
        tapSegments(engine, "2");

        await user.click(within(actionBar()).getByRole("button", {name: "Rename"}));
        const dialog = screen.getByRole("dialog", {name: "Rename room"});
        const input = within(dialog).getByRole("textbox", {name: "Room name"});
        const submit = within(dialog).getByRole("button", {name: "Rename"});

        await user.clear(input);
        await user.type(input, "   ");
        expect(submit).toBeDisabled();
        await user.type(input, "{Enter}");
        expect(mutations.rename).not.toHaveBeenCalled();

        await user.clear(input);
        await user.type(input, "  Kitchen  ");
        await user.click(submit);

        expect(mutations.rename).toHaveBeenCalledWith({segment_id: "2", name: "Kitchen"});
    });

    it("splits the selected room along the cutting line in centimetres", async () => {
        const user = userEvent.setup();
        const engine = renderPage();
        tapSegments(engine, "3");

        await user.click(within(actionBar()).getByRole("button", {name: "Split"}));
        expect(engine.structures).toHaveLength(1);
        // Room taps are ignored while the cutting line is placed
        tapSegments(engine, "1");
        expect(engine.selected).toEqual(["3"]);

        await user.click(within(actionBar()).getByRole("button", {name: "Split"}));

        expect(mutations.split).toHaveBeenCalledWith({
            segment_id: "3",
            pA: {x: 425, y: 425},
            pB: {x: 575, y: 575},
        });
        expect(engine.structures).toHaveLength(0);
    });

    it("loads the saved restrictions and keeps Save disabled until one is added, moved or removed", async () => {
        const user = userEvent.setup();
        const engine = renderPage();

        await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));
        expect(engine.interactionMode).toBe("structures");
        expect(engine.structures.map(s => s.type)).toEqual([VirtualWallClientStructure.TYPE, NoGoAreaClientStructure.TYPE]);
        const save = within(actionBar()).getByRole("button", {name: "Save"});
        expect(save).toBeDisabled();

        // Moved
        const wall = engine.structures[0] as VirtualWallClientStructure;
        wall.x0 += 4;
        act(() => {
            engine.emit("change");
        });
        expect(save).toBeEnabled();
        wall.x0 -= 4;
        act(() => {
            engine.emit("change");
        });
        expect(save).toBeDisabled();

        // Removed
        act(() => {
            engine.removeClientStructure(wall);
        });
        expect(save).toBeEnabled();
        act(() => {
            engine.addClientStructure(wall);
        });

        // Added
        await user.click(within(actionBar()).getByRole("button", {name: "Add no-go zone"}));
        expect(save).toBeEnabled();

        await user.click(save);

        expect(mutations.restrictions).toHaveBeenCalledWith({
            virtualWalls: [
                {points: {pA: {x: 100, y: 200}, pB: {x: 300, y: 400}}},
            ],
            restrictedZones: [
                {
                    type: ValetudoRestrictedZoneType.Regular,
                    points: {pA: {x: 1000, y: 1000}, pB: {x: 1100, y: 1000}, pC: {x: 1100, y: 1100}, pD: {x: 1000, y: 1100}},
                },
                {
                    type: ValetudoRestrictedZoneType.Regular,
                    points: {pA: {x: 425, y: 425}, pB: {x: 575, y: 425}, pC: {x: 575, y: 575}, pD: {x: 425, y: 575}},
                },
            ],
        });
        // Saved, so nothing is pending anymore
        expect(save).toBeDisabled();
    });

    it("offers only the restriction types the robot supports", async () => {
        const user = userEvent.setup();
        renderPage();
        vi.mocked(useCombinedVirtualRestrictionsPropertiesQuery).mockReturnValue(queryResult({
            supportedRestrictedZoneTypes: [ValetudoRestrictedZoneType.Regular],
        }));

        await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));

        expect(within(actionBar()).getByRole("button", {name: "Add wall"})).toBeInTheDocument();
        expect(within(actionBar()).getByRole("button", {name: "Add no-go zone"})).toBeInTheDocument();
        expect(within(actionBar()).queryByRole("button", {name: "Add no-mop zone"})).not.toBeInTheDocument();
    });

    it("saves annotations in the classic payload shape", async () => {
        const user = userEvent.setup();
        renderPage();

        await user.click(within(modeSwitcher()).getByRole("button", {name: "Annotations"}));
        const save = within(actionBar()).getByRole("button", {name: "Save"});
        expect(save).toBeDisabled();

        await user.click(within(actionBar()).getByRole("button", {name: "Add curtain"}));
        await user.click(save);

        expect(mutations.annotations).toHaveBeenCalledWith([
            {type: ValetudoMapAnnotationType.Threshold, points: [{x: 10, y: 20}, {x: 30, y: 40}]},
            {type: ValetudoMapAnnotationType.Curtain, points: [{x: 450, y: 450}, {x: 550, y: 550}]},
        ]);
    });

    it("asks before leaving with unsaved changes; Stay keeps the structures", async () => {
        const user = userEvent.setup();
        const engine = renderPage();
        await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));
        await user.click(within(actionBar()).getByRole("button", {name: "Add wall"}));
        const structures = engine.getClientStructures();

        await user.click(screen.getByRole("button", {name: "Back"}));
        const sheet = screen.getByRole("dialog", {name: "Unsaved changes"});
        await user.click(within(sheet).getByRole("button", {name: "Stay"}));

        expect(screen.queryByRole("dialog", {name: "Unsaved changes"})).not.toBeInTheDocument();
        expect(screen.queryByText("More page")).not.toBeInTheDocument();
        expect(engine.getClientStructures()).toEqual(structures);
        expect(within(actionBar()).getByRole("button", {name: "Save"})).toBeEnabled();
    });

    it("leaves through Back after Discard without asking twice", async () => {
        const user = userEvent.setup();
        renderPage();
        await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));
        await user.click(within(actionBar()).getByRole("button", {name: "Add wall"}));

        await user.click(screen.getByRole("button", {name: "Back"}));
        await user.click(within(screen.getByRole("dialog", {name: "Unsaved changes"})).getByRole("button", {name: "Discard"}));

        expect(screen.getByText("More page")).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("asks before leaving through the tab bar; Stay keeps the structures", async () => {
        const user = userEvent.setup();
        const engine = renderPage();
        await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));
        await user.click(within(actionBar()).getByRole("button", {name: "Add wall"}));
        const structures = engine.getClientStructures();

        await user.click(within(screen.getByRole("navigation", {name: "Main"})).getByRole("link", {name: "Home"}));
        await user.click(within(screen.getByRole("dialog", {name: "Unsaved changes"})).getByRole("button", {name: "Stay"}));

        expect(screen.queryByText("Home page")).not.toBeInTheDocument();
        expect(engine.getClientStructures()).toEqual(structures);
        expect(within(actionBar()).getByRole("button", {name: "Save"})).toBeEnabled();

        await user.click(within(screen.getByRole("navigation", {name: "Main"})).getByRole("link", {name: "Home"}));
        await user.click(within(screen.getByRole("dialog", {name: "Unsaved changes"})).getByRole("button", {name: "Discard"}));
        expect(screen.getByText("Home page")).toBeInTheDocument();
    });

    it("leaves through the tab bar without asking when nothing changed", async () => {
        const user = userEvent.setup();
        renderPage();
        await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));

        await user.click(within(screen.getByRole("navigation", {name: "Main"})).getByRole("link", {name: "Home"}));

        expect(screen.getByText("Home page")).toBeInTheDocument();
    });

    it("asks before switching modes with unsaved changes; Discard switches and drops them", async () => {
        const user = userEvent.setup();
        const engine = renderPage();
        await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));
        await user.click(within(actionBar()).getByRole("button", {name: "Add wall"}));

        await user.click(within(modeSwitcher()).getByRole("button", {name: "Annotations"}));
        await user.click(within(screen.getByRole("dialog", {name: "Unsaved changes"})).getByRole("button", {name: "Discard"}));

        expect(within(modeSwitcher()).getByRole("button", {name: "Annotations"})).toHaveAttribute("aria-pressed", "true");
        expect(engine.structures.map(s => s.type)).toEqual(["ThresholdClientStructure"]);
    });

    it("leaves without asking when nothing changed", async () => {
        const user = userEvent.setup();
        renderPage();
        await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));

        await user.click(screen.getByRole("button", {name: "Back"}));

        expect(screen.getByText("More page")).toBeInTheDocument();
    });

    describe("mirrors and windows", () => {
        const openGlassMode = async (fixture: Fixture = {}): Promise<{ engine: FakeEngine, user: ReturnType<typeof userEvent.setup> }> => {
            const user = userEvent.setup();
            const engine = renderPage(fixture);
            await user.click(within(modeSwitcher()).getByRole("button", {name: "Mirrors & windows"}));

            return {engine: engine, user: user};
        };
        const status = (): HTMLElement => within(actionBar()).getByRole("status");
        const moveTo = (engine: FakeEngine, structure: GlassLineClientStructure, line: GlassLine): void => {
            structure.x0 = line.x1 / 5;
            structure.y0 = line.y1 / 5;
            structure.x1 = line.x2 / 5;
            structure.y1 = line.y2 / 5;
            act(() => {
                engine.emit("change");
            });
        };

        beforeEach(() => {
            mockMatchMedia();
        });

        it("shows the saved lines on the unfiltered map with the removed area, without playing the preview", async () => {
            const {engine} = await openGlassMode({glassLines: [CLOSING_LINE]});

            expect(holder.rawMap).toBe(glassTestMap);
            expect(engine.structures.map(s => s.type)).toEqual([GlassLineClientStructure.TYPE]);
            const line = engine.structures[0] as GlassLineClientStructure;
            expect([line.x0, line.y0, line.x1, line.y1]).toEqual([41, 4, 41, 15]);
            expect(status()).toHaveTextContent("1.0 m² of 3.0 m² lie behind the line and are removed from the map.");
            expect(engine.overlay?.frameAt(performance.now()).phase).toBe("done");
            expect(within(actionBar()).getByRole("button", {name: "Save"})).toBeDisabled();
        });

        it("plays the preview after a line was drawn and says when it does not close the opening", async () => {
            const {engine, user} = await openGlassMode();
            expect(status()).toHaveTextContent("Add a line on every mirror, window or glass door.");
            expect(engine.overlay).toBeUndefined();

            await user.click(within(actionBar()).getByRole("button", {name: "Add line"}));
            const line = engine.structures[0] as GlassLineClientStructure;
            moveTo(engine, line, SHORT_LINE);

            expect(status()).toHaveTextContent(NOT_CLOSED_TEXT);
            expect(engine.overlay?.frameAt(performance.now()).phase).toBe("flood");

            moveTo(engine, line, CLOSING_LINE);
            expect(status()).toHaveTextContent("1.0 m² of 3.0 m² lie behind the line and are removed from the map.");
            expect(engine.overlay?.frameAt(performance.now()).phase).toBe("flood");
        });

        it("also plays the preview when a line is moved back to where it was saved", async () => {
            const {engine} = await openGlassMode({glassLines: [CLOSING_LINE]});
            const line = engine.structures[0] as GlassLineClientStructure;

            moveTo(engine, line, SHORT_LINE);
            moveTo(engine, line, CLOSING_LINE);

            expect(within(actionBar()).getByRole("button", {name: "Save"})).toBeDisabled();
            expect(engine.overlay?.frameAt(performance.now()).phase).toBe("flood");
        });

        it("jumps to the end of the preview when the user prefers reduced motion", async () => {
            mockMatchMedia({"(prefers-reduced-motion: reduce)": true});
            const {engine, user} = await openGlassMode();

            await user.click(within(actionBar()).getByRole("button", {name: "Add line"}));
            moveTo(engine, engine.structures[0] as GlassLineClientStructure, CLOSING_LINE);

            expect(engine.overlay?.frameAt(performance.now()).phase).toBe("done");
        });

        it("saves all lines in whole centimetres", async () => {
            const {engine, user} = await openGlassMode({glassLines: [CLOSING_LINE]});
            const save = within(actionBar()).getByRole("button", {name: "Save"});

            await user.click(within(actionBar()).getByRole("button", {name: "Add line"}));
            moveTo(engine, engine.structures[1] as GlassLineClientStructure, SHORT_LINE);
            expect(save).toBeEnabled();
            await user.click(save);

            expect(mutations.glass).toHaveBeenCalledWith([CLOSING_LINE, SHORT_LINE]);
            expect(save).toBeDisabled();
        });

        it("deletes a line and saves the empty list", async () => {
            const {engine, user} = await openGlassMode({glassLines: [CLOSING_LINE]});

            act(() => {
                engine.removeClientStructure(engine.structures[0]);
            });
            expect(engine.overlay).toBeUndefined();
            await user.click(within(actionBar()).getByRole("button", {name: "Save"}));

            expect(mutations.glass).toHaveBeenCalledWith([]);
        });

        it("asks before leaving with unsaved lines", async () => {
            const {user} = await openGlassMode();
            await user.click(within(actionBar()).getByRole("button", {name: "Add line"}));

            await user.click(screen.getByRole("button", {name: "Back"}));

            expect(screen.getByRole("dialog", {name: "Unsaved changes"})).toBeInTheDocument();
        });

        it("shows the regular map again in the other modes", async () => {
            const {engine, user} = await openGlassMode({glassLines: [CLOSING_LINE]});

            await user.click(within(modeSwitcher()).getByRole("button", {name: "Restrictions"}));

            expect(holder.rawMap).toBe(mapWithRestrictions);
            expect(engine.overlay).toBeUndefined();
        });
    });
});
