import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GyroInput } from "../GyroInput";
import { ZERO_VECTOR } from "../useMovementSampler";

const setWindow = (props: Record<string, unknown>): void => {
    for (const [key, value] of Object.entries(props)) {
        Object.defineProperty(window, key, {configurable: true, writable: true, value: value});
    }
};

const orient = (beta: number | null, gamma: number | null): void => {
    const event = new Event("deviceorientation");
    Object.assign(event, {beta: beta, gamma: gamma});
    act(() => {
        window.dispatchEvent(event);
    });
};

const renderGyro = (enabled = true) => {
    const onMove = vi.fn();
    const onStop = vi.fn();
    const view = render(<GyroInput enabled={enabled} vector={ZERO_VECTOR} onMove={onMove} onStop={onStop}/>);

    return {...view, onMove: onMove, onStop: onStop};
};

describe("GyroInput", () => {
    beforeEach(() => {
        setWindow({isSecureContext: true, innerWidth: 390, innerHeight: 844});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        setWindow({isSecureContext: undefined, innerWidth: 1024, innerHeight: 768});
    });

    it("asks for HTTPS outside a secure context", () => {
        setWindow({isSecureContext: false});
        renderGyro();

        expect(screen.getByText("Gyro control requires Valetudo to be opened via HTTPS.")).toBeInTheDocument();
    });

    it("explains when the browser has no motion sensor API", () => {
        vi.stubGlobal("DeviceOrientationEvent", undefined);
        renderGyro();

        expect(screen.getByText("This browser does not provide motion sensor data.")).toBeInTheDocument();
    });

    it.each([
        ["granted", "Waiting for motion sensor data…"],
        ["denied", "Motion sensor access was denied. Allow it in the browser settings and reload the page."],
    ])("asks for sensor permission where the browser requires it (%s)", async (answer, message) => {
        const requestPermission = vi.fn(async () => answer);
        vi.stubGlobal("DeviceOrientationEvent", Object.assign(function DeviceOrientationEvent() {
            return undefined;
        }, {requestPermission: requestPermission}));
        renderGyro();

        await userEvent.click(screen.getByRole("button", {name: "Allow motion sensor access"}));
        expect(requestPermission).toHaveBeenCalledTimes(1);
        expect(await screen.findByText(message)).toBeInTheDocument();
    });

    it("treats a failed permission request as denied", async () => {
        vi.stubGlobal("DeviceOrientationEvent", Object.assign(function DeviceOrientationEvent() {
            return undefined;
        }, {requestPermission: vi.fn(async () => {
            throw new Error("needs a user gesture");
        })}));
        renderGyro();

        await userEvent.click(screen.getByRole("button", {name: "Allow motion sensor access"}));
        expect(await screen.findByText(/Motion sensor access was denied/)).toBeInTheDocument();
    });

    it("waits for sensor data before offering the hold button", () => {
        renderGyro();

        expect(screen.getByText("Waiting for motion sensor data…")).toBeInTheDocument();
        orient(null, null);
        expect(screen.queryByRole("button", {name: "Hold to drive"})).not.toBeInTheDocument();
        orient(40, 0);
        expect(screen.getByRole("button", {name: "Hold to drive"})).toBeInTheDocument();
    });

    it("drives relative to the neutral position taken on press, at most every 100 ms", () => {
        vi.useFakeTimers();
        const {onMove} = renderGyro();
        orient(40, 0);
        orient(30, 0);
        expect(onMove).not.toHaveBeenCalled();

        fireEvent.pointerDown(screen.getByRole("button", {name: "Hold to drive"}), {pointerId: 1});
        expect(screen.getByRole("button", {name: "Tilt to drive"})).toBeInTheDocument();

        orient(15.5, 0);
        expect(onMove).toHaveBeenCalledTimes(1);
        expect(onMove.mock.lastCall![0].velocity).toBeCloseTo(0.5, 6);
        expect(onMove.mock.lastCall![0].angle).toBeCloseTo(0, 6);

        act(() => {
            vi.advanceTimersByTime(50);
        });
        orient(0, 0);
        expect(onMove).toHaveBeenCalledTimes(1);

        act(() => {
            vi.advanceTimersByTime(60);
        });
        orient(30, -14.5);
        expect(onMove).toHaveBeenCalledTimes(2);
        expect(onMove.mock.lastCall![0].velocity).toBeCloseTo(0, 6);
        expect(onMove.mock.lastCall![0].angle).toBeCloseTo(-60, 6);
    });

    it.each(["pointerUp", "pointerCancel", "lostPointerCapture"] as const)("stops immediately on %s", (eventName) => {
        vi.useFakeTimers();
        const {onMove, onStop} = renderGyro();
        orient(40, 0);
        const button = screen.getByRole("button", {name: "Hold to drive"});
        fireEvent.pointerDown(button, {pointerId: 1});
        orient(20, 0);
        onStop.mockClear();

        fireEvent[eventName](button, {pointerId: 1});
        expect(onStop).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("button", {name: "Hold to drive"})).toBeInTheDocument();

        act(() => {
            vi.advanceTimersByTime(500);
        });
        orient(0, 0);
        expect(onMove).toHaveBeenCalledTimes(1);
    });

    it("stops and asks for portrait orientation when the phone is turned", () => {
        const {onStop} = renderGyro();
        orient(40, 0);
        fireEvent.pointerDown(screen.getByRole("button", {name: "Hold to drive"}), {pointerId: 1});
        onStop.mockClear();

        setWindow({innerWidth: 844, innerHeight: 390});
        act(() => {
            window.dispatchEvent(new Event("resize"));
        });

        expect(onStop).toHaveBeenCalled();
        expect(screen.getByText("Hold the phone in portrait orientation.")).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /to drive/})).not.toBeInTheDocument();
    });

    it("stops when manual control gets disabled while holding", () => {
        const {onStop, rerender} = renderGyro();
        orient(40, 0);
        fireEvent.pointerDown(screen.getByRole("button", {name: "Hold to drive"}), {pointerId: 1});
        onStop.mockClear();

        rerender(<GyroInput enabled={false} vector={ZERO_VECTOR} onMove={vi.fn()} onStop={onStop}/>);
        expect(onStop).toHaveBeenCalled();
        expect(screen.getByRole("button", {name: "Hold to drive"})).toBeDisabled();
    });

    it("cannot be held while manual control is disabled", () => {
        const {onMove} = renderGyro(false);
        orient(40, 0);
        const button = screen.getByRole("button", {name: "Hold to drive"});

        expect(button).toBeDisabled();
        fireEvent.pointerDown(button, {pointerId: 1});
        orient(10, 0);
        expect(onMove).not.toHaveBeenCalled();
    });
});
