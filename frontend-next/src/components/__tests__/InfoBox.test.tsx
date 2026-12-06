import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InfoBox } from "../InfoBox";

describe("InfoBox", () => {
    it("is a note named by its title", () => {
        render(<InfoBox variant="warning" title="Restart required">Changes apply after a restart.</InfoBox>);

        const note = screen.getByRole("note", {name: "Restart required"});
        expect(note).toHaveTextContent("Changes apply after a restart.");
        expect(note).toHaveAttribute("data-variant", "warning");
    });

    it.each(["info", "warning", "error"] as const)("renders the %s variant without a title", variant => {
        render(<InfoBox variant={variant}>Plain text</InfoBox>);

        const note = screen.getByRole("note");
        expect(note).toHaveAttribute("data-variant", variant);
        expect(note).toHaveTextContent("Plain text");
        expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    });
});
