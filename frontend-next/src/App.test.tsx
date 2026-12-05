import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("@api/client", () => {
    return {
        fetchValetudoVersionInformation: vi.fn().mockResolvedValue({release: "2026.10.0", commit: "abc"}),
    };
});

describe("App", () => {
    it("renders the heading and the Valetudo version", async () => {
        render(<App/>);

        expect(screen.getByRole("heading", {name: "Valetudo – New UI"})).toBeInTheDocument();
        expect(await screen.findByText("Valetudo 2026.10.0")).toBeInTheDocument();
    });
});
