import { RobotAttribute, RobotAttributeClass, StatusState } from "@api/RawRobotState";
import { Capability, RobotInformation, TimerInformation, ValetudoTimerActionType } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    useBasicControlMutation,
    useCurrentStatisticsQuery,
    usePresetSelectionMutation,
    usePresetSelectionsQuery,
    useRobotAttributeQuery,
    useRobotInformationQuery,
    useRobotMapQuery,
    useRobotStatusQuery,
    useTimerInfoQuery,
    useValetudoCustomizationsQuery,
} from "@api/hooks";
import { CapabilitiesProvider } from "../../shell/CapabilitiesProvider";
import { mockMatchMedia } from "../../test/matchMedia";
import HomePage from "../HomePage";

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useBasicControlMutation: vi.fn(),
        useCurrentStatisticsQuery: vi.fn(),
        usePresetSelectionMutation: vi.fn(),
        usePresetSelectionsQuery: vi.fn(),
        useRobotAttributeQuery: vi.fn(),
        useRobotInformationQuery: vi.fn(),
        useRobotMapQuery: vi.fn(),
        useRobotStatusQuery: vi.fn(),
        useTimerInfoQuery: vi.fn(),
        useValetudoCustomizationsQuery: vi.fn(),
    };
});

// Like the real MapView, the stub offers a Retry button when the map query failed
vi.mock("../../map/MapView", async () => {
    const hooks = await import("@api/hooks");

    return {
        default: ({interactive}: { interactive?: boolean }) => {
            const {isError} = hooks.useRobotMapQuery();

            return (
                <div data-testid="map-view" data-interactive={interactive ? "true" : "false"}>
                    {isError && <button type="button">Retry map</button>}
                </div>
            );
        },
    };
});

const S5_CAPABILITIES = [
    Capability.BasicControl,
    Capability.FanSpeedControl,
    Capability.WaterUsageControl,
    Capability.CurrentStatistics,
];

const MOCK_CAPABILITIES = [...S5_CAPABILITIES, Capability.OperationModeControl];

const statusAttribute = (value: StatusState["value"], flag: string = "none", errorMessage?: string): RobotAttribute => {
    return {
        __class: RobotAttributeClass.StatusState,
        metaData: {},
        value: value,
        flag: flag,
        ...(errorMessage !== undefined ? {error: {message: errorMessage}} : {}),
    } as RobotAttribute;
};

const baseAttributes = (status: RobotAttribute): RobotAttribute[] => {
    return [
        status,
        {__class: RobotAttributeClass.BatteryState, metaData: {}, level: 78, flag: "discharging"},
        {__class: RobotAttributeClass.PresetSelectionState, metaData: {}, type: "fan_speed", value: "high"},
        {__class: RobotAttributeClass.PresetSelectionState, metaData: {}, type: "water_grade", value: "low"},
        {__class: RobotAttributeClass.PresetSelectionState, metaData: {}, type: "operation_mode", value: "vacuum"},
    ];
};

const s5Information: RobotInformation = {
    manufacturer: "Roborock",
    modelName: "S5",
    implementation: "RoborockS5ValetudoRobot",
    modelDetails: {supportedAttachments: [], supportedDockComponents: []},
};

interface Fixture {
    capabilities: Capability[];
    attributes?: RobotAttribute[];
    attributesError?: boolean;
    robotInformation?: RobotInformation;
    timers?: TimerInformation;
    statistics?: { type: string, value: number }[];
    basicPending?: string;
    mapError?: boolean;
}

const basicMutate = vi.fn();
const presetMutate = vi.fn();
const refetchAttributes = vi.fn();

const queryResult = (data: unknown, isError = false, refetch = vi.fn()): never => {
    return {
        data: data,
        isPending: data === undefined && !isError,
        isError: isError,
        refetch: refetch,
    } as never;
};

const renderHome = (fixture: Fixture): void => {
    const attributes = fixture.attributes;
    const attributesError = fixture.attributesError ?? false;

    vi.mocked(useRobotStatusQuery).mockImplementation((() => {
        const status = attributes?.find(a => a.__class === RobotAttributeClass.StatusState);

        return queryResult(status, attributesError, refetchAttributes);
    }) as never);
    vi.mocked(useRobotAttributeQuery).mockImplementation(((clazz: RobotAttributeClass, select?: (a: RobotAttribute[]) => unknown) => {
        if (attributes === undefined) {
            return queryResult(undefined, attributesError, refetchAttributes);
        }
        const filtered = attributes.filter(a => a.__class === clazz);

        return queryResult(select ? select(filtered) : filtered, false, refetchAttributes);
    }) as never);
    vi.mocked(useBasicControlMutation).mockReturnValue({
        mutate: basicMutate,
        isPending: fixture.basicPending !== undefined,
        variables: fixture.basicPending,
    } as never);
    vi.mocked(usePresetSelectionsQuery).mockImplementation(((capability: Capability) => {
        const presets: Record<string, string[]> = {
            [Capability.FanSpeedControl]: ["low", "medium", "high", "max", "custom"],
            [Capability.WaterUsageControl]: ["low", "medium", "high"],
            [Capability.OperationModeControl]: ["vacuum", "mop", "vacuum_and_mop"],
        };

        return queryResult(presets[capability]);
    }) as never);
    vi.mocked(usePresetSelectionMutation).mockReturnValue({mutate: presetMutate, isPending: false} as never);
    vi.mocked(useRobotInformationQuery).mockReturnValue(queryResult(fixture.robotInformation ?? s5Information));
    vi.mocked(useTimerInfoQuery).mockReturnValue(queryResult(fixture.timers ?? {}));
    vi.mocked(useCurrentStatisticsQuery).mockReturnValue(queryResult(fixture.statistics ?? []));
    vi.mocked(useValetudoCustomizationsQuery).mockReturnValue(queryResult({friendlyName: "Robi"}));
    vi.mocked(useRobotMapQuery).mockReturnValue(queryResult(fixture.mapError ? undefined : {}, fixture.mapError ?? false));

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], fixture.capabilities);

    render(
        <QueryClientProvider client={queryClient}>
            <CapabilitiesProvider>
                <MemoryRouter>
                    <div style={{width: "320px"}} data-testid="viewport">
                        <HomePage/>
                    </div>
                </MemoryRouter>
            </CapabilitiesProvider>
        </QueryClientProvider>
    );
};

const tileTitles = (name: string): HTMLElement[] => {
    return screen.queryAllByText(name).filter(element => {
        return /title/.test(element.className);
    });
};

describe("HomePage", () => {
    beforeEach(() => {
        basicMutate.mockReset();
        presetMutate.mockReset();
        refetchAttributes.mockReset();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("renders only the tiles an S5-like robot supports", () => {
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("docked"))});

        expect(tileTitles("Mode")).toHaveLength(0);
        expect(tileTitles("Dock")).toHaveLength(0);
        expect(tileTitles("Fan speed")).toHaveLength(1);
        expect(tileTitles("Water usage")).toHaveLength(1);
        expect(tileTitles("Next timer")).toHaveLength(1);

        // Status, fan speed, water usage, map, timer
        expect(screen.getByTestId("dashboard-grid").children).toHaveLength(5);
    });

    it("renders mode and dock tiles when the robot has them", () => {
        renderHome({
            capabilities: MOCK_CAPABILITIES,
            attributes: [
                ...baseAttributes(statusAttribute("docked")),
                {__class: RobotAttributeClass.DockStatusState, metaData: {}, value: "drying"},
                {__class: RobotAttributeClass.DockComponentState, metaData: {}, type: "water_tank_clean", value: "ok"},
                {__class: RobotAttributeClass.DockComponentState, metaData: {}, type: "dustbag", value: "missing"},
            ],
            robotInformation: {
                ...s5Information,
                modelDetails: {supportedAttachments: [], supportedDockComponents: ["dustbag", "water_tank_clean"]},
            },
        });

        expect(tileTitles("Mode")).toHaveLength(1);
        expect(screen.getByText("Vacuum")).toBeInTheDocument();

        const dockTile = tileTitles("Dock")[0].closest("div[class*=tile]") as HTMLElement;
        expect(within(dockTile).getByText("Drying mop")).toBeInTheDocument();
        expect(within(dockTile).getByText("Freshwater")).toBeInTheDocument();
        expect(within(dockTile).getByText("OK")).toBeInTheDocument();
        expect(within(dockTile).getByText("Dustbag")).toBeInTheDocument();
        expect(within(dockTile).getByText("Missing")).toBeInTheDocument();

        expect(screen.getByTestId("dashboard-grid").children).toHaveLength(7);
    });

    it("shows the robot name, state and battery", () => {
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("cleaning", "segment"))});

        expect(screen.getByRole("heading", {name: "Robi", level: 1})).toBeInTheDocument();
        expect(screen.getByText("Cleaning")).toBeInTheDocument();
        expect(screen.getByText("Segment cleanup")).toBeInTheDocument();
        expect(screen.getByText("78 %")).toBeInTheDocument();
    });

    it("makes Pause the primary action while cleaning and sends it", async () => {
        const user = userEvent.setup();
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("cleaning"))});

        const pause = screen.getByRole("button", {name: "Pause"});
        expect(pause.className).toMatch(/primary/);
        expect(screen.queryByRole("button", {name: "Start"})).not.toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Stop"})).toBeEnabled();
        expect(screen.getByRole("button", {name: "Dock"})).toBeDisabled();

        await user.click(pause);
        expect(basicMutate).toHaveBeenCalledWith("pause");
    });

    it("makes Start the primary action while docked and sends it", async () => {
        const user = userEvent.setup();
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("docked"))});

        const start = screen.getByRole("button", {name: "Start"});
        expect(start.className).toMatch(/primary/);
        expect(screen.getByRole("button", {name: "Stop"})).toBeDisabled();
        expect(screen.getByRole("button", {name: "Dock"})).toBeDisabled();

        await user.click(start);
        expect(basicMutate).toHaveBeenCalledWith("start");
    });

    it("offers Resume and Dock for a resumable pause", async () => {
        const user = userEvent.setup();
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("paused", "resumable"))});

        expect(screen.getByRole("button", {name: "Resume"})).toBeEnabled();
        await user.click(screen.getByRole("button", {name: "Dock"}));
        expect(basicMutate).toHaveBeenCalledWith("home");
    });

    it("shows the pressed action as loading while the command is pending", () => {
        renderHome({
            capabilities: S5_CAPABILITIES,
            attributes: baseAttributes(statusAttribute("cleaning")),
            basicPending: "stop",
        });

        expect(screen.getByRole("button", {name: "Stop"})).toHaveAttribute("aria-busy", "true");
        expect(screen.getByRole("button", {name: "Pause"})).toBeDisabled();
        expect(screen.getByRole("button", {name: "Pause"})).not.toHaveAttribute("aria-busy");
    });

    it("leaves out the actions without the basic control capability", () => {
        renderHome({capabilities: [Capability.FanSpeedControl], attributes: baseAttributes(statusAttribute("docked"))});

        expect(screen.getByText("Docked")).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Start"})).not.toBeInTheDocument();
    });

    it("keeps the other tiles when the robot state fails to load", async () => {
        const user = userEvent.setup();
        renderHome({capabilities: S5_CAPABILITIES, attributesError: true});

        expect(screen.getAllByText("Couldn't load").length).toBeGreaterThan(0);
        await user.click(screen.getAllByRole("button", {name: "Retry"})[0]);
        expect(refetchAttributes).toHaveBeenCalled();

        expect(tileTitles("Next timer")).toHaveLength(1);
        expect(screen.getByTestId("map-view")).toBeInTheDocument();
    });

    it("wraps a long error message instead of overflowing at 320 px", () => {
        const message = "E".repeat(40) + " " + "x".repeat(159);
        expect(message).toHaveLength(200);
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("error", "none", message))});

        const detail = screen.getByText(message);
        expect(getComputedStyle(detail).overflowWrap).toBe("anywhere");

        screen.getByTestId("viewport").querySelectorAll("*").forEach(element => {
            expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth);
        });
    });

    it("shows the current statistics while the robot is working", () => {
        renderHome({
            capabilities: S5_CAPABILITIES,
            attributes: baseAttributes(statusAttribute("cleaning")),
            statistics: [{type: "time", value: 754}, {type: "area", value: 234_000}],
        });

        expect(screen.getByText("12 min · 23.4 m²")).toBeInTheDocument();
    });

    it("does not fetch statistics while docked", () => {
        vi.mocked(useCurrentStatisticsQuery).mockClear();
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("docked"))});

        expect(useCurrentStatisticsQuery).not.toHaveBeenCalled();
    });

    it("selects a preset from the sheet and closes it", async () => {
        const user = userEvent.setup();
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("docked"))});

        await user.click(screen.getByRole("button", {name: /Fan speed/}));
        const sheet = screen.getByRole("dialog", {name: "Fan speed"});
        expect(within(sheet).queryByRole("button", {name: "Custom"})).not.toBeInTheDocument();
        expect(within(sheet).getByRole("button", {name: "High"})).toHaveAttribute("aria-pressed", "true");

        await user.click(within(sheet).getByRole("button", {name: "Max"}));
        expect(presetMutate).toHaveBeenCalledWith("max");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("shows the next enabled timer in local time and links to the classic timers", () => {
        vi.useFakeTimers({toFake: ["Date"]});
        // Monday, 08:00 UTC
        vi.setSystemTime(new Date("2026-12-07T08:00:00Z"));
        const timer = (id: string, enabled: boolean, dow: number[], hour: number) => {
            return {
                id: id,
                enabled: enabled,
                dow: dow,
                hour: hour,
                minute: 30,
                action: {type: ValetudoTimerActionType.FULL_CLEANUP, params: {}},
            };
        };
        renderHome({
            capabilities: S5_CAPABILITIES,
            attributes: baseAttributes(statusAttribute("docked")),
            timers: {
                a: timer("a", false, [1], 8),
                b: timer("b", true, [3], 6),
                c: timer("c", true, [1], 7),
            },
        });

        // c already ran today, so b on Wednesday is next
        const next = new Date("2026-12-09T06:30:00Z");
        const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][next.getDay()];
        const time = `${String(next.getHours()).padStart(2, "0")}:${String(next.getMinutes()).padStart(2, "0")}`;

        const link = screen.getByRole("link", {name: /Next timer/});
        expect(link).toHaveAttribute("href", "../#/valetudo/timers");
        expect(within(link).getByText(`${weekday} ${time}`)).toBeInTheDocument();
    });

    it("says so when no timer is enabled", () => {
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("docked"))});

        expect(screen.getByText("No timers")).toBeInTheDocument();
    });

    it("links the whole map tile to the live map on phones", () => {
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("docked"))});

        const link = screen.getByRole("link", {name: "Open map"});
        expect(link).toHaveAttribute("href", "/map");
        expect(within(link).getByTestId("map-view")).toHaveAttribute("data-interactive", "false");
    });

    it("never puts the map's Retry button inside a link", () => {
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("docked")), mapError: true});

        expect(screen.getByRole("button", {name: "Retry map"})).toBeInTheDocument();
        expect(document.querySelectorAll("a button")).toHaveLength(0);
        expect(screen.getByTestId("dashboard-grid").children).toHaveLength(5);
    });

    it("puts an interactive map in its own column on desktop", () => {
        mockMatchMedia({"(min-width: 750px)": true});
        renderHome({capabilities: S5_CAPABILITIES, attributes: baseAttributes(statusAttribute("docked"))});

        const map = screen.getByTestId("map-view");
        expect(map).toHaveAttribute("data-interactive", "true");
        expect(map.closest("a")).toBeNull();
        expect(screen.getByRole("link", {name: "Open map"})).toHaveAttribute("href", "/map");
        expect(within(screen.getByTestId("dashboard-grid")).queryByTestId("map-view")).not.toBeInTheDocument();
        // Status, fan speed, water usage, timer
        expect(screen.getByTestId("dashboard-grid").children).toHaveLength(4);
    });
});
