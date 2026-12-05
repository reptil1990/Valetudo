import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Sheet } from "../Sheet";

describe("Sheet", () => {
    it("renders nothing when closed", () => {
        render(<Sheet open={false} onClose={vi.fn()} title="Fan speed">Body</Sheet>);

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.queryByText("Body")).not.toBeInTheDocument();
    });

    it("renders a labelled modal dialog when open", () => {
        render(<Sheet open onClose={vi.fn()} title="Fan speed">Body</Sheet>);

        const dialog = screen.getByRole("dialog", {name: "Fan speed"});
        expect(dialog).toHaveAttribute("aria-modal", "true");
        expect(screen.getByText("Body")).toBeInTheDocument();
    });

    it("closes on Escape", async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        render(<Sheet open onClose={onClose} title="Fan speed">Body</Sheet>);

        await user.keyboard("{Escape}");
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("closes on backdrop click and on the close button", async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        render(<Sheet open onClose={onClose} title="Fan speed">Body</Sheet>);

        await user.click(screen.getByTestId("sheet-backdrop"));
        expect(onClose).toHaveBeenCalledTimes(1);

        await user.click(screen.getByRole("button", {name: "Close"}));
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it("does not close when clicking inside the sheet", async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        render(<Sheet open onClose={onClose} title="Fan speed">Body</Sheet>);

        await user.click(screen.getByText("Body"));
        expect(onClose).not.toHaveBeenCalled();
    });

    it("traps focus inside the sheet and restores it on close", async () => {
        const user = userEvent.setup();
        const {rerender} = render(
            <>
                <button>Outside</button>
                <Sheet open={false} onClose={vi.fn()} title="Fan speed">
                    <button>Low</button>
                    <button>High</button>
                </Sheet>
            </>
        );
        const outside = screen.getByRole("button", {name: "Outside"});
        outside.focus();

        rerender(
            <>
                <button>Outside</button>
                <Sheet open onClose={vi.fn()} title="Fan speed">
                    <button>Low</button>
                    <button>High</button>
                </Sheet>
            </>
        );
        const close = screen.getByRole("button", {name: "Close"});
        const high = screen.getByRole("button", {name: "High"});
        expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);

        high.focus();
        await user.tab();
        expect(close).toHaveFocus();

        await user.tab({shift: true});
        expect(high).toHaveFocus();

        rerender(
            <>
                <button>Outside</button>
                <Sheet open={false} onClose={vi.fn()} title="Fan speed">
                    <button>Low</button>
                    <button>High</button>
                </Sheet>
            </>
        );
        expect(outside).toHaveFocus();
    });
});
