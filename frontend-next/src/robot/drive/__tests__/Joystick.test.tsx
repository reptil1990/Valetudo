import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Joystick } from "../Joystick";
import { ZERO_VECTOR } from "../useMovementSampler";

const renderJoystick = (enabled = true) => {
    const onMove = vi.fn();
    const onStop = vi.fn();
    render(<Joystick enabled={enabled} vector={ZERO_VECTOR} onMove={onMove} onStop={onStop}/>);
    const pad = screen.getByLabelText("Joystick");
    vi.spyOn(pad, "getBoundingClientRect").mockReturnValue({
        left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200, x: 0, y: 0, toJSON: () => ({}),
    });

    return {pad: pad, onMove: onMove, onStop: onStop};
};

describe("Joystick", () => {
    it("maps the stick position like the classic joystick: velocity = y, angle = x × 120", () => {
        const {pad, onMove} = renderJoystick();

        fireEvent.pointerDown(pad, {pointerId: 1, clientX: 100, clientY: 0});
        expect(onMove).toHaveBeenLastCalledWith({velocity: 1, angle: 0});

        fireEvent.pointerMove(pad, {pointerId: 1, clientX: 150, clientY: 150});
        expect(onMove).toHaveBeenLastCalledWith({velocity: -0.5, angle: 60});

        fireEvent.pointerMove(pad, {pointerId: 1, clientX: 0, clientY: 100});
        expect(onMove).toHaveBeenLastCalledWith({velocity: 0, angle: -120});
    });

    it("keeps the stick inside the base", () => {
        const {pad, onMove} = renderJoystick();

        fireEvent.pointerDown(pad, {pointerId: 1, clientX: 400, clientY: 100});
        expect(onMove).toHaveBeenLastCalledWith({velocity: 0, angle: 120});

        fireEvent.pointerMove(pad, {pointerId: 1, clientX: 200, clientY: 0});
        const vector = onMove.mock.lastCall![0];
        expect(vector.velocity).toBeCloseTo(Math.SQRT1_2, 6);
        expect(vector.angle).toBeCloseTo(Math.SQRT1_2 * 120, 6);
    });

    it.each(["pointerUp", "pointerCancel", "lostPointerCapture"] as const)("stops on %s", (eventName) => {
        const {pad, onStop} = renderJoystick();

        fireEvent.pointerDown(pad, {pointerId: 1, clientX: 100, clientY: 0});
        fireEvent[eventName](pad, {pointerId: 1});
        expect(onStop).toHaveBeenCalledTimes(1);
    });

    it("ignores moves without a press and a second pointer", () => {
        const {pad, onMove} = renderJoystick();

        fireEvent.pointerMove(pad, {pointerId: 1, clientX: 100, clientY: 0});
        expect(onMove).not.toHaveBeenCalled();

        fireEvent.pointerDown(pad, {pointerId: 1, clientX: 100, clientY: 100});
        fireEvent.pointerMove(pad, {pointerId: 2, clientX: 100, clientY: 0});
        expect(onMove).toHaveBeenCalledTimes(1);
    });

    it("does nothing while disabled", () => {
        const {pad, onMove} = renderJoystick(false);

        fireEvent.pointerDown(pad, {pointerId: 1, clientX: 100, clientY: 0});
        fireEvent.pointerMove(pad, {pointerId: 1, clientX: 100, clientY: 0});
        expect(onMove).not.toHaveBeenCalled();
        expect(pad).toHaveAttribute("aria-disabled", "true");
    });
});
