import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "../Markdown";

describe("Markdown", () => {
    // First on purpose: once the renderer chunk has loaded, React.lazy renders it without suspending
    it("shows a placeholder while the renderer loads", async () => {
        const {container} = render(<Markdown>{"Text"}</Markdown>);

        expect(container.querySelector("[aria-busy=\"true\"]")).not.toBeNull();
        expect(await screen.findByText("Text")).toBeInTheDocument();
    });

    it("renders GitHub-flavoured markdown", async () => {
        render(<Markdown>{"### Changelog\n\n| Version | Date |\n| --- | --- |\n| 2026.12.0 | today |\n\n~~old~~ and **new**"}</Markdown>);

        expect(await screen.findByRole("heading", {name: "Changelog", level: 3})).toBeInTheDocument();
        const table = screen.getByRole("table");
        expect(within(table).getByRole("columnheader", {name: "Version"})).toBeInTheDocument();
        expect(within(table).getByRole("cell", {name: "2026.12.0"})).toBeInTheDocument();
        expect(screen.getByText("old").tagName).toBe("DEL");
        expect(screen.getByText("new").tagName).toBe("STRONG");
    });

    it("renders the raw HTML the help texts use", async () => {
        render(<Markdown>{"Made by <a href=\"https://example.org\">someone</a>.<br/>Thanks"}</Markdown>);

        expect(await screen.findByRole("link", {name: "someone"})).toHaveAttribute("href", "https://example.org");
        expect(screen.getByText(/Thanks/)).toBeInTheDocument();
    });

    it("opens markdown and raw HTML links in a new tab", async () => {
        render(<Markdown>{"[Docs](https://valetudo.cloud) and <a href=\"https://example.org\">raw</a>"}</Markdown>);

        for (const name of ["Docs", "raw"]) {
            const link = await screen.findByRole("link", {name: name});
            expect(link).toHaveAttribute("target", "_blank");
            expect(link.getAttribute("rel")?.split(" ")).toContain("noopener");
        }
    });
});
