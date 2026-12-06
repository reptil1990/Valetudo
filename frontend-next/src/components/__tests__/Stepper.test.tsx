import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Stepper } from "../Stepper";

describe("Stepper", () => {
    it("steps by one within the bounds", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<Stepper value={2} min={1} max={3} onChange={onChange}/>);

        await user.click(screen.getByRole("button", {name: "Increase"}));
        await user.click(screen.getByRole("button", {name: "Decrease"}));

        expect(onChange.mock.calls).toEqual([[3], [1]]);
    });

    it("disables the buttons at the bounds", () => {
        const {rerender} = render(<Stepper value={1} min={1} max={3} onChange={vi.fn()}/>);
        expect(screen.getByRole("button", {name: "Decrease"})).toBeDisabled();
        expect(screen.getByRole("button", {name: "Increase"})).toBeEnabled();

        rerender(<Stepper value={3} min={1} max={3} onChange={vi.fn()}/>);
        expect(screen.getByRole("button", {name: "Increase"})).toBeDisabled();
    });

    it("shows the formatted value", () => {
        render(<Stepper value={2} min={1} max={3} onChange={vi.fn()} format={value => `${value}×`}/>);

        expect(screen.getByText("2×")).toBeInTheDocument();
    });
});
