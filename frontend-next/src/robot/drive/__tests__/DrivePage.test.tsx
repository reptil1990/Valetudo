import { Capability, ManualControlCommand } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendHighResolutionManualControlInteraction, sendManualControlInteraction } from "@api/client";
import {
    useDuststreamingConfigurationQuery,
    useDuststreamingPropertiesQuery,
    useHighResolutionManualControlInteraction,
    useHighResolutionManualControlStateQuery,
    useManualControlInteraction,
    useManualControlPropertiesQuery,
    useManualControlStateQuery,
} from "@api/hooks";
import { CapabilitiesProvider } from "../../../shell/CapabilitiesProvider";
import DrivePage from "../../DrivePage";
import DriveScreen from "../DriveScreen";

vi.mock("@api/client", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/client")>(),
        sendManualControlInteraction: vi.fn(),
        sendHighResolutionManualControlInteraction: vi.fn(),
    };
});

vi.mock("@api/hooks", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/hooks")>(),
        useDuststreamingConfigurationQuery: vi.fn(),
        useDuststreamingPropertiesQuery: vi.fn(),
        useHighResolutionManualControlInteraction: vi.fn(),
        useHighResolutionManualControlStateQuery: vi.fn(),
        useManualControlInteraction: vi.fn(),
        useManualControlPropertiesQuery: vi.fn(),
        useManualControlStateQuery: vi.fn(),
    };
});

vi.mock("jsmpeg", () => {
    return {
        Player: vi.fn(function Player() {
            return {destroy: vi.fn()};
        }),
        FetchSource: vi.fn(),
        CRTCompositor: vi.fn(),
    };
});

const ALL_COMMANDS: ManualControlCommand[] = ["forward", "backward", "rotate_clockwise", "rotate_counterclockwise"];

const queryResult = (data: unknown): never => {
    return {data: data, isPending: data === undefined, isError: false} as never;
};

interface Fixture {
    capabilities: Capability[];
    enabled?: boolean;
    camera?: { enabled: boolean, installed: boolean };
}

const mutate = vi.fn();
let manualControlEnabled = false;

const renderDrive = (fixture: Fixture, Page: React.ComponentType = DriveScreen) => {
    manualControlEnabled = fixture.enabled ?? false;

    const state = (): never => queryResult({enabled: manualControlEnabled});
    vi.mocked(useManualControlStateQuery).mockImplementation(state);
    vi.mocked(useHighResolutionManualControlStateQuery).mockImplementation(state);
    vi.mocked(useManualControlPropertiesQuery).mockReturnValue(queryResult({supportedMovementCommands: ALL_COMMANDS}));
    vi.mocked(useManualControlInteraction).mockReturnValue({mutate: mutate, isPending: false} as never);
    vi.mocked(useHighResolutionManualControlInteraction).mockReturnValue({mutate: mutate, isPending: false} as never);
    vi.mocked(useDuststreamingConfigurationQuery).mockReturnValue(queryResult(fixture.camera && {enabled: fixture.camera.enabled}));
    vi.mocked(useDuststreamingPropertiesQuery).mockReturnValue(queryResult(fixture.camera && {
        width: 640,
        height: 480,
        duststreamerInstalled: fixture.camera.installed,
    }));

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], fixture.capabilities);

    const tree = (): React.ReactElement => (
        <QueryClientProvider client={queryClient}>
            <CapabilitiesProvider>
                <MemoryRouter>
                    <Page/>
                </MemoryRouter>
            </CapabilitiesProvider>
        </QueryClientProvider>
    );
    const view = render(tree());

    return {
        ...view,
        setEnabled: (enabled: boolean) => {
            manualControlEnabled = enabled;
            view.rerender(tree());
        },
    };
};

const flush = async (ms = 0): Promise<void> => {
    await act(async () => vi.advanceTimersByTimeAsync(ms));
};

const ZERO = {action: "move", vector: {velocity: 0, angle: 0}};
const FORWARD = {action: "move", vector: {velocity: 1, angle: 0}};

describe("DrivePage", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        vi.mocked(sendManualControlInteraction).mockReset().mockResolvedValue(undefined);
        vi.mocked(sendHighResolutionManualControlInteraction).mockReset().mockResolvedValue(undefined);
    });

    afterEach(() => {
        vi.useRealTimers();
        Object.defineProperty(document, "hidden", {configurable: true, get: () => false});
    });

    it("loads the drive screen on demand for its route", async () => {
        vi.useRealTimers();
        renderDrive({capabilities: [Capability.ManualControl]}, DrivePage);

        expect(await screen.findByRole("switch", {name: "Enable manual control"})).toBeInTheDocument();
    });

    it("explains that the robot cannot be driven when neither capability is supported", () => {
        renderDrive({capabilities: [Capability.BasicControl]});

        expect(screen.getByRole("heading", {name: "Drive", level: 1})).toBeInTheDocument();
        expect(screen.getByText("This robot does not support manual control.")).toBeInTheDocument();
        expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    });

    it("keeps the controls disabled until manual control is enabled", () => {
        renderDrive({capabilities: [Capability.ManualControl]});

        const toggle = screen.getByRole("switch", {name: "Enable manual control"});
        expect(toggle).toHaveAttribute("aria-checked", "false");
        expect(screen.getByRole("button", {name: "D-Pad"})).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByRole("button", {name: "Forward"})).toBeDisabled();

        fireEvent.click(toggle);
        expect(mutate).toHaveBeenCalledWith({action: "enable"});
    });

    it("disables manual control through the switch", () => {
        renderDrive({capabilities: [Capability.HighResolutionManualControl], enabled: true});

        fireEvent.click(screen.getByRole("switch", {name: "Enable manual control"}));
        expect(mutate).toHaveBeenCalledWith({action: "disable"});
    });

    it("offers all four input modes and starts with the joystick for high-resolution control", () => {
        renderDrive({capabilities: [Capability.HighResolutionManualControl, Capability.ManualControl], enabled: true});

        for (const mode of ["Joystick", "D-Pad", "Keyboard", "Gyro"]) {
            expect(screen.getByRole("button", {name: mode})).toBeInTheDocument();
        }
        expect(screen.getByRole("button", {name: "Joystick"})).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByLabelText("Joystick")).toBeInTheDocument();
    });

    it("falls back to standard commands and sends forward for velocity > 0.3", async () => {
        renderDrive({capabilities: [Capability.ManualControl], enabled: true});
        const forward = screen.getByRole("button", {name: "Forward"});

        fireEvent.pointerDown(forward, {pointerId: 1});
        await flush();
        expect(sendManualControlInteraction).toHaveBeenLastCalledWith({action: "move", movementCommand: "forward"});
        await flush(500);
        expect(sendManualControlInteraction).toHaveBeenCalledTimes(3);

        fireEvent.pointerUp(forward, {pointerId: 1});
        await flush(2000);
        expect(sendManualControlInteraction).toHaveBeenCalledTimes(3);
        expect(sendHighResolutionManualControlInteraction).not.toHaveBeenCalled();
    });

    it("sends vectors with high-resolution control and a zero vector on release", async () => {
        renderDrive({capabilities: [Capability.HighResolutionManualControl], enabled: true});
        fireEvent.click(screen.getByRole("button", {name: "D-Pad"}));
        const forward = screen.getByRole("button", {name: "Forward"});

        fireEvent.pointerDown(forward, {pointerId: 1});
        await flush();
        expect(sendHighResolutionManualControlInteraction).toHaveBeenLastCalledWith(FORWARD);

        fireEvent.pointerUp(forward, {pointerId: 1});
        await flush();
        expect(sendHighResolutionManualControlInteraction).toHaveBeenLastCalledWith(ZERO);
        const calls = vi.mocked(sendHighResolutionManualControlInteraction).mock.calls.length;
        await flush(2000);
        expect(sendHighResolutionManualControlInteraction).toHaveBeenCalledTimes(calls);
        expect(sendManualControlInteraction).not.toHaveBeenCalled();
    });

    const startDriving = async () => {
        const view = renderDrive({capabilities: [Capability.HighResolutionManualControl], enabled: true});
        fireEvent.click(screen.getByRole("button", {name: "Keyboard"}));
        fireEvent.keyDown(window, {key: "w"});
        await flush();
        expect(sendHighResolutionManualControlInteraction).toHaveBeenLastCalledWith(FORWARD);

        return view;
    };

    const expectStopped = async () => {
        await flush();
        expect(sendHighResolutionManualControlInteraction).toHaveBeenLastCalledWith(ZERO);
        const calls = vi.mocked(sendHighResolutionManualControlInteraction).mock.calls.length;
        await flush(2000);
        expect(sendHighResolutionManualControlInteraction).toHaveBeenCalledTimes(calls);
        expect(mutate).not.toHaveBeenCalled();
    };

    it("stops when the input mode changes", async () => {
        await startDriving();

        fireEvent.click(screen.getByRole("button", {name: "D-Pad"}));
        await expectStopped();
    });

    it("stops when the tab is hidden", async () => {
        await startDriving();

        act(() => {
            Object.defineProperty(document, "hidden", {configurable: true, get: () => true});
            document.dispatchEvent(new Event("visibilitychange"));
        });
        await expectStopped();
    });

    it("stops when manual control gets disabled", async () => {
        const {setEnabled} = await startDriving();

        setEnabled(false);
        await expectStopped();
        expect(screen.getByRole("switch", {name: "Enable manual control"})).toHaveAttribute("aria-checked", "false");
    });

    it("stops without disabling manual control when the page is left", async () => {
        const {unmount} = await startDriving();

        unmount();
        await vi.advanceTimersByTimeAsync(0);
        expect(sendHighResolutionManualControlInteraction).toHaveBeenLastCalledWith(ZERO);
        const calls = vi.mocked(sendHighResolutionManualControlInteraction).mock.calls.length;
        await vi.advanceTimersByTimeAsync(2000);
        expect(sendHighResolutionManualControlInteraction).toHaveBeenCalledTimes(calls);
        expect(mutate).not.toHaveBeenCalled();
    });

    it("shows the camera stream when dust streaming is enabled", () => {
        renderDrive({
            capabilities: [Capability.HighResolutionManualControl, Capability.Duststreaming],
            camera: {enabled: true, installed: true},
        });

        expect(screen.getByRole("region", {name: "Camera"})).toBeInTheDocument();
    });

    it.each([
        ["switched off", [Capability.HighResolutionManualControl, Capability.Duststreaming], {enabled: false, installed: true}],
        ["unsupported", [Capability.HighResolutionManualControl], undefined],
    ])("shows no camera when dust streaming is %s", (_name, capabilities, camera) => {
        renderDrive({capabilities: capabilities, camera: camera});

        expect(screen.queryByRole("region", {name: "Camera"})).not.toBeInTheDocument();
        if (camera === undefined) {
            expect(useDuststreamingPropertiesQuery).not.toHaveBeenCalled();
        }
    });
});
