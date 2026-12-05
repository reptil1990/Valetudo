import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SegmentedControl } from "../SegmentedControl";

const options = [
    {value: "auto", label: "Auto"},
    {value: "light", label: "Light"},
    {value: "dark", label: "Dark"},
] as const;

describe("SegmentedControl", () => {
    it("calls onChange with the clicked value", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<SegmentedControl options={[...options]} value="auto" onChange={onChange}/>);

        await user.click(screen.getByRole("button", {name: "Dark"}));
        expect(onChange).toHaveBeenCalledWith("dark");
    });

    it("marks only the active option as pressed", () => {
        render(<SegmentedControl options={[...options]} value="light" onChange={vi.fn()}/>);

        expect(screen.getByRole("button", {name: "Light"})).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByRole("button", {name: "Auto"})).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByRole("button", {name: "Dark"})).toHaveAttribute("aria-pressed", "false");
    });

    it("does not call onChange when disabled", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<SegmentedControl options={[...options]} value="auto" onChange={onChange} disabled/>);

        await user.click(screen.getByRole("button", {name: "Dark"}));
        expect(onChange).not.toHaveBeenCalled();
    });
});
