import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Tile } from "../Tile";

describe("Tile", () => {
    it("shows the error state and calls onRetry", async () => {
        const user = userEvent.setup();
        const onRetry = vi.fn();
        render(<Tile title="Status" state="error" onRetry={onRetry}>Content</Tile>);

        expect(screen.getByText("Couldn't load")).toBeInTheDocument();
        expect(screen.queryByText("Content")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", {name: "Retry"}));
        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("is a keyboard reachable button when onClick is given", async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        render(<Tile title="Mode" onClick={onClick}>Vacuum</Tile>);

        const button = screen.getByRole("button", {name: /Mode/});
        await user.tab();
        expect(button).toHaveFocus();

        await user.keyboard("{Enter}");
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("is not a button without onClick", () => {
        render(<Tile title="Mode">Vacuum</Tile>);

        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.getByText("Vacuum")).toBeInTheDocument();
    });

    it("renders a busy skeleton instead of the content while loading", () => {
        render(<Tile title="Mode" state="loading">Vacuum</Tile>);

        expect(screen.queryByText("Vacuum")).not.toBeInTheDocument();
        expect(screen.getByText("Mode").closest("[aria-busy='true']")).not.toBeNull();
    });

    it("does not render a nested button while in error state with onClick", () => {
        render(<Tile title="Mode" state="error" onClick={vi.fn()} onRetry={vi.fn()}>Vacuum</Tile>);

        expect(screen.getAllByRole("button")).toHaveLength(1);
    });
});
