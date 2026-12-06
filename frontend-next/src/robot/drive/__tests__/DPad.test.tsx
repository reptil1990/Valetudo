import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DPad } from "../DPad";

const renderDPad = (enabled = true) => {
    const onMove = vi.fn();
    const onStop = vi.fn();
    render(<DPad enabled={enabled} onMove={onMove} onStop={onStop}/>);

    return {onMove: onMove, onStop: onStop};
};

describe("DPad", () => {
    it.each([
        ["Forward", {velocity: 1, angle: 0}],
        ["Backward", {velocity: -1, angle: 0}],
        ["Rotate left", {velocity: 0, angle: -120}],
        ["Rotate right", {velocity: 0, angle: 120}],
    ])("drives %s while held", (name, vector) => {
        const {onMove, onStop} = renderDPad();
        const button = screen.getByRole("button", {name: name});

        fireEvent.pointerDown(button, {pointerId: 1});
        expect(onMove).toHaveBeenLastCalledWith(vector);
        expect(onStop).not.toHaveBeenCalled();

        fireEvent.pointerUp(button, {pointerId: 1});
        expect(onStop).toHaveBeenCalledTimes(1);
    });

    it.each(["pointerCancel", "lostPointerCapture"] as const)("stops on %s", (eventName) => {
        const {onStop} = renderDPad();
        const button = screen.getByRole("button", {name: "Forward"});

        fireEvent.pointerDown(button, {pointerId: 1});
        fireEvent[eventName](button, {pointerId: 1});
        expect(onStop).toHaveBeenCalledTimes(1);
    });

    it("disables its buttons until manual control is enabled", () => {
        const {onMove} = renderDPad(false);

        for (const name of ["Forward", "Backward", "Rotate left", "Rotate right"]) {
            const button = screen.getByRole("button", {name: name});
            expect(button).toBeDisabled();
            fireEvent.pointerDown(button, {pointerId: 1});
        }
        expect(onMove).not.toHaveBeenCalled();
    });
});
