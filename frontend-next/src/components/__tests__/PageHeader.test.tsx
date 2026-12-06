import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PageHeader } from "../PageHeader";

describe("PageHeader", () => {
    it("renders the title, subtitle and actions", () => {
        render(
            <MemoryRouter>
                <PageHeader title="Quirks" subtitle="Firmware-specific settings" actions={<button>Refresh</button>}/>
            </MemoryRouter>
        );

        expect(screen.getByRole("heading", {name: "Quirks", level: 1})).toBeInTheDocument();
        expect(screen.getByText("Firmware-specific settings")).toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Refresh"})).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Back"})).not.toBeInTheDocument();
    });

    it("goes back to the previous page", async () => {
        const user = userEvent.setup();
        render(
            <MemoryRouter initialEntries={["/more", "/options/robot/quirks"]} initialIndex={1}>
                <Routes>
                    <Route path="/more" element={<p>More page</p>}/>
                    <Route path="/options/robot/quirks" element={<PageHeader title="Quirks" back/>}/>
                </Routes>
            </MemoryRouter>
        );

        await user.click(screen.getByRole("button", {name: "Back"}));

        expect(screen.getByText("More page")).toBeInTheDocument();
    });

    it("goes to More when the page was opened directly", async () => {
        const user = userEvent.setup();
        render(
            <MemoryRouter initialEntries={["/statistics"]}>
                <Routes>
                    <Route path="/more" element={<p>More page</p>}/>
                    <Route path="/statistics" element={<PageHeader title="Statistics" back/>}/>
                </Routes>
            </MemoryRouter>
        );

        await user.click(screen.getByRole("button", {name: "Back"}));

        expect(screen.getByText("More page")).toBeInTheDocument();
    });
});
