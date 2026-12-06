import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { KeyboardInput } from "../KeyboardInput";
import { ZERO_VECTOR } from "../useMovementSampler";

const renderKeyboard = (highResolution: boolean, enabled = true) => {
    const onMove = vi.fn();
    const onStop = vi.fn();
    const view = render(
        <KeyboardInput enabled={enabled} highResolution={highResolution} vector={ZERO_VECTOR} onMove={onMove} onStop={onStop}/>
    );

    return {...view, onMove: onMove, onStop: onStop};
};

describe("KeyboardInput", () => {
    it("combines keys into a normalised vector with high-resolution control", () => {
        const {onMove, onStop} = renderKeyboard(true);

        fireEvent.keyDown(window, {key: "w"});
        expect(onMove).toHaveBeenLastCalledWith({velocity: 1, angle: 0});

        fireEvent.keyDown(window, {key: "ArrowRight"});
        const vector = onMove.mock.lastCall![0];
        expect(vector.velocity).toBeCloseTo(Math.SQRT1_2, 6);
        expect(vector.angle).toBeCloseTo(Math.SQRT1_2 * 120, 6);

        fireEvent.keyUp(window, {key: "w"});
        expect(onMove).toHaveBeenLastCalledWith({velocity: 0, angle: 120});

        fireEvent.keyUp(window, {key: "ArrowRight"});
        expect(onStop).toHaveBeenCalledTimes(1);
    });

    it("prefers forward/backward over turning with standard control", () => {
        const {onMove, onStop} = renderKeyboard(false);

        fireEvent.keyDown(window, {key: "d"});
        expect(onMove).toHaveBeenLastCalledWith({velocity: 0, angle: 120});
        fireEvent.keyDown(window, {key: "ArrowDown"});
        expect(onMove).toHaveBeenLastCalledWith({velocity: -1, angle: 0});
        fireEvent.keyUp(window, {key: "ArrowDown"});
        expect(onMove).toHaveBeenLastCalledWith({velocity: 0, angle: 120});
        fireEvent.keyDown(window, {key: "a"});
        expect(onStop).toHaveBeenCalledTimes(1);
    });

    it("ignores other keys, repeats and typing into fields", () => {
        const {onMove} = renderKeyboard(true);
        const input = document.createElement("input");
        document.body.appendChild(input);

        fireEvent.keyDown(window, {key: "x"});
        fireEvent.keyDown(input, {key: "w"});
        expect(onMove).not.toHaveBeenCalled();

        fireEvent.keyDown(window, {key: "W"});
        fireEvent.keyDown(window, {key: "w"});
        expect(onMove).toHaveBeenCalledTimes(1);
        input.remove();
    });

    it("stops and forgets held keys when the window loses focus", () => {
        const {onMove, onStop} = renderKeyboard(true);

        fireEvent.keyDown(window, {key: "w"});
        fireEvent.blur(window);
        expect(onStop).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(window, {key: "w"});
        expect(onMove).toHaveBeenCalledTimes(2);
    });

    it("does nothing while disabled", () => {
        const {onMove} = renderKeyboard(true, false);

        fireEvent.keyDown(window, {key: "w"});
        expect(onMove).not.toHaveBeenCalled();
    });

    it("shows which keys drive the robot", () => {
        renderKeyboard(true);

        expect(screen.getByText("W")).toBeInTheDocument();
        expect(screen.getByText("A")).toBeInTheDocument();
        expect(screen.getByText("S")).toBeInTheDocument();
        expect(screen.getByText("D")).toBeInTheDocument();
    });
});
