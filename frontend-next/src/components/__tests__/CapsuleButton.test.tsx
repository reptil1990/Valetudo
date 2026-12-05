import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CapsuleButton } from "../CapsuleButton";

describe("CapsuleButton", () => {
    it("fires onClick", async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        render(<CapsuleButton onClick={onClick}>Dock</CapsuleButton>);

        await user.click(screen.getByRole("button", {name: "Dock"}));
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("is disabled and does not fire onClick while loading", async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        render(<CapsuleButton variant="primary" icon="pause" loading onClick={onClick}>Pause</CapsuleButton>);

        const button = screen.getByRole("button", {name: "Pause"});
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute("aria-busy", "true");

        await user.click(button);
        expect(onClick).not.toHaveBeenCalled();
    });

    it("does not fire onClick when disabled", async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        render(<CapsuleButton disabled onClick={onClick}>Stop</CapsuleButton>);

        await user.click(screen.getByRole("button", {name: "Stop"}));
        expect(onClick).not.toHaveBeenCalled();
    });
});
