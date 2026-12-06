import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SelectSheet } from "../SelectSheet";

type Fan = "low" | "high" | "max";

const options: { value: Fan, label: string, description?: string }[] = [
    {value: "low", label: "Quiet"},
    {value: "high", label: "Strong", description: "Better on carpets"},
    {value: "max", label: "Turbo"},
];

describe("SelectSheet", () => {
    it("renders nothing when closed", () => {
        render(<SelectSheet open={false} onClose={vi.fn()} title="Fan speed" options={options} value="high" onSelect={vi.fn()}/>);

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("marks the current value", () => {
        render(<SelectSheet open onClose={vi.fn()} title="Fan speed" options={options} value="high" onSelect={vi.fn()}/>);

        expect(screen.getByRole("dialog", {name: "Fan speed"})).toBeInTheDocument();
        expect(screen.getByRole("button", {name: /Strong/})).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByRole("button", {name: "Quiet"})).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByRole("button", {name: "Turbo"})).toHaveAttribute("aria-pressed", "false");
        expect(screen.getByText("Better on carpets")).toBeInTheDocument();
    });

    it("selects an option and closes", async () => {
        const user = userEvent.setup();
        const onSelect = vi.fn();
        const onClose = vi.fn();
        render(<SelectSheet open onClose={onClose} title="Fan speed" options={options} value="high" onSelect={onSelect}/>);

        await user.click(screen.getByRole("button", {name: "Turbo"}));

        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith("max");
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
