import { act, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Markdown } from "../Markdown";

// The renderer chunk only arrives once the test releases it, so the placeholder test does not race a slow import
const rendererChunk = vi.hoisted(() => {
    let release: () => void = () => undefined;
    const released = new Promise<void>(resolve => {
        release = resolve;
    });

    return {released: released, release: () => release()};
});

vi.mock("../MarkdownRenderer", async importOriginal => {
    const original = await importOriginal();
    await rendererChunk.released;

    return original;
});

describe("Markdown", () => {
    beforeAll(async () => {
        await vi.importActual("../MarkdownRenderer");
    }, 60_000);

    // First on purpose: once the renderer chunk has loaded, React.lazy renders it without suspending
    it("shows a placeholder while the renderer loads", async () => {
        const {container} = render(<Markdown>{"Text"}</Markdown>);

        expect(container.querySelector("[aria-busy=\"true\"]")).not.toBeNull();
        expect(screen.queryByText("Text")).not.toBeInTheDocument();

        await act(async () => {
            rendererChunk.release();
            await rendererChunk.released;
        });

        expect(await screen.findByText("Text")).toBeInTheDocument();
        expect(container.querySelector("[aria-busy=\"true\"]")).toBeNull();
    });

    describe("once the renderer has loaded", () => {
        beforeEach(() => {
            rendererChunk.release();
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
});
