import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Slider } from "../Slider";

describe("Slider", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("reports every value while dragging and commits once on release with the final value", () => {
        const onChange = vi.fn();
        const onCommit = vi.fn();
        render(<Slider label="Volume" min={0} max={100} value={10} onChange={onChange} onCommit={onCommit}/>);

        const slider = screen.getByRole("slider", {name: "Volume"});
        fireEvent.input(slider, {target: {value: "20"}});
        fireEvent.input(slider, {target: {value: "35"}});

        expect(onChange.mock.calls).toEqual([[20], [35]]);
        expect(onCommit).not.toHaveBeenCalled();
        expect(slider).toHaveValue("35");

        fireEvent.change(slider);

        expect(onCommit).toHaveBeenCalledTimes(1);
        expect(onCommit).toHaveBeenCalledWith(35);
    });

    it("keeps the committed value until the new value arrives", () => {
        const props = {label: "Volume", min: 0, max: 100, onChange: vi.fn(), onCommit: vi.fn()};
        const {rerender} = render(<Slider {...props} value={10}/>);
        const slider = screen.getByRole("slider", {name: "Volume"});

        fireEvent.input(slider, {target: {value: "60"}});
        fireEvent.change(slider);
        expect(slider).toHaveValue("60");

        rerender(<Slider {...props} value={60}/>);
        expect(slider).toHaveValue("60");

        rerender(<Slider {...props} value={40}/>);
        expect(slider).toHaveValue("40");
    });

    it("returns to the given value when it does not follow the commit", () => {
        vi.useFakeTimers();
        render(<Slider label="Volume" min={0} max={100} value={10} onChange={vi.fn()} onCommit={vi.fn()}/>);
        const slider = screen.getByRole("slider", {name: "Volume"});

        fireEvent.input(slider, {target: {value: "60"}});
        fireEvent.change(slider);
        expect(slider).toHaveValue("60");

        act(() => {
            vi.advanceTimersByTime(5_000);
        });
        expect(slider).toHaveValue("10");
    });

    it("can be disabled", () => {
        render(<Slider label="Volume" min={0} max={100} value={10} onChange={vi.fn()} onCommit={vi.fn()} disabled/>);

        expect(screen.getByRole("slider", {name: "Volume"})).toBeDisabled();
    });
});
