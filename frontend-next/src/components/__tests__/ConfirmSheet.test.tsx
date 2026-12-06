import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmSheet } from "../ConfirmSheet";

const renderSheet = (open = true): { onConfirm: ReturnType<typeof vi.fn>, onCancel: ReturnType<typeof vi.fn> } => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
        <ConfirmSheet
            open={open}
            title="Reset main brush?"
            body="The remaining time starts over."
            confirmLabel="Reset"
            destructive
            onConfirm={onConfirm}
            onCancel={onCancel}
        />
    );

    return {onConfirm: onConfirm, onCancel: onCancel};
};

describe("ConfirmSheet", () => {
    it("renders nothing when closed", () => {
        renderSheet(false);

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("shows the title and body", () => {
        renderSheet();

        expect(screen.getByRole("dialog", {name: "Reset main brush?"})).toBeInTheDocument();
        expect(screen.getByText("The remaining time starts over.")).toBeInTheDocument();
    });

    it("calls onConfirm only from the confirm button", async () => {
        const user = userEvent.setup();
        const {onConfirm, onCancel} = renderSheet();

        await user.click(screen.getByRole("button", {name: "Reset"}));

        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(onCancel).not.toHaveBeenCalled();
    });

    it.each([
        ["the cancel button", async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", {name: "Cancel"}))],
        ["the close button", async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", {name: "Close"}))],
        ["the backdrop", async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByTestId("sheet-backdrop"))],
        ["Escape", async (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Escape}")],
    ])("cancels without confirming via %s", async (_, act) => {
        const user = userEvent.setup();
        const {onConfirm, onCancel} = renderSheet();

        await act(user);

        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onConfirm).not.toHaveBeenCalled();
    });
});
