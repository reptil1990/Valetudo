import { QueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("@api/client", async importOriginal => {
    return {
        ...await importOriginal<typeof import("@api/client")>(),
        fetchCapabilities: vi.fn().mockResolvedValue([]),
    };
});

const renderGallery = (): void => {
    window.location.hash = "#/_components";
    render(<App queryClient={new QueryClient({defaultOptions: {queries: {retry: false}}})}/>);
};

describe("App", () => {
    // The gallery's chunk loads before the tests, so a busy machine cannot make the lazy route miss the query timeout
    beforeAll(async () => {
        await import("./pages/ComponentGallery");
    }, 60_000);

    it("renders the component gallery at /_components", async () => {
        renderGallery();

        // Rendering every component takes a while on a busy machine; only that part is left to a timeout
        expect(await screen.findByRole("heading", {name: "Components", level: 1}, {timeout: 5000})).toBeInTheDocument();
    });

    it("switches the theme setting from the gallery", async () => {
        const user = userEvent.setup();
        renderGallery();

        expect(await screen.findByRole("button", {name: "Light"})).toHaveAttribute("aria-pressed", "true");

        await user.click(screen.getByRole("button", {name: "Dark"}));
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
        expect(window.localStorage.getItem("valetudo-next-palette-mode")).toBe(JSON.stringify("dark"));
        expect(window.localStorage.getItem("palette-mode")).toBeNull();

        await user.click(screen.getByRole("button", {name: "Light"}));
        expect(document.documentElement).toHaveAttribute("data-theme", "light");
    });
});
