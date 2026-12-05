import { Capability } from "@api/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { HashRouter, Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CapabilitiesProvider } from "../CapabilitiesProvider";
import { NavigationGuardProvider, useNavigationGuard } from "../NavigationGuard";
import { NavRail } from "../NavRail";
import { TabBar } from "../TabBar";

// A page whose typed text stands for unsaved work
const Editor = (): React.ReactElement => {
    const [text, setText] = React.useState("");

    useNavigationGuard(() => text !== "");

    return (
        <label>
            Draft
            <input
                value={text}
                onChange={event => {
                    setText(event.target.value);
                }}
            />
        </label>
    );
};

const pages = (
    <Routes>
        <Route path="/" element={<p>Home page</p>}/>
        <Route path="/more" element={<p>More page</p>}/>
        <Route path="/edit" element={<Editor/>}/>
    </Routes>
);

const renderShell = (nav: React.ReactElement): void => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    queryClient.setQueryData(["capabilities"], [Capability.ConsumableMonitoring]);

    render(
        <QueryClientProvider client={queryClient}>
            <CapabilitiesProvider>
                <MemoryRouter initialEntries={["/", "/edit"]} initialIndex={1}>
                    <NavigationGuardProvider>
                        {pages}
                        {nav}
                    </NavigationGuardProvider>
                </MemoryRouter>
            </CapabilitiesProvider>
        </QueryClientProvider>
    );
};

const nav = (): HTMLElement => screen.getByRole("navigation", {name: "Main"});
const unsavedSheet = (): HTMLElement => screen.getByRole("dialog", {name: "Unsaved changes"});

describe("NavigationGuard", () => {
    it("keeps a TabBar click from leaving unsaved changes and asks instead", async () => {
        const user = userEvent.setup();
        renderShell(<TabBar/>);
        await user.type(screen.getByRole("textbox", {name: "Draft"}), "wall");

        await user.click(within(nav()).getByRole("link", {name: "More"}));

        expect(unsavedSheet()).toBeInTheDocument();
        expect(screen.queryByText("More page")).not.toBeInTheDocument();
        expect(screen.getByRole("textbox", {name: "Draft"})).toHaveValue("wall");
    });

    it("goes to the clicked destination on Discard", async () => {
        const user = userEvent.setup();
        renderShell(<TabBar/>);
        await user.type(screen.getByRole("textbox", {name: "Draft"}), "wall");

        await user.click(within(nav()).getByRole("link", {name: "More"}));
        await user.click(within(unsavedSheet()).getByRole("button", {name: "Discard"}));

        expect(screen.getByText("More page")).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("stays on the page with the unsaved work on Stay", async () => {
        const user = userEvent.setup();
        renderShell(<TabBar/>);
        await user.type(screen.getByRole("textbox", {name: "Draft"}), "wall");

        await user.click(within(nav()).getByRole("link", {name: "Home"}));
        await user.click(within(unsavedSheet()).getByRole("button", {name: "Stay"}));

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.queryByText("Home page")).not.toBeInTheDocument();
        expect(screen.getByRole("textbox", {name: "Draft"})).toHaveValue("wall");
    });

    it("navigates at once without unsaved changes", async () => {
        const user = userEvent.setup();
        renderShell(<TabBar/>);

        await user.click(within(nav()).getByRole("link", {name: "More"}));

        expect(screen.getByText("More page")).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("guards the desktop rail the same way", async () => {
        const user = userEvent.setup();
        renderShell(<NavRail/>);
        await user.type(screen.getByRole("textbox", {name: "Draft"}), "wall");

        await user.click(within(nav()).getByRole("link", {name: "Consumables"}));
        expect(unsavedSheet()).toBeInTheDocument();
        await user.click(within(unsavedSheet()).getByRole("button", {name: "Discard"}));

        expect(screen.queryByRole("textbox", {name: "Draft"})).not.toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("stops guarding once the page is gone", async () => {
        const user = userEvent.setup();
        renderShell(<TabBar/>);
        await user.type(screen.getByRole("textbox", {name: "Draft"}), "wall");
        await user.click(within(nav()).getByRole("link", {name: "More"}));
        await user.click(within(unsavedSheet()).getByRole("button", {name: "Discard"}));

        await user.click(within(nav()).getByRole("link", {name: "Home"}));

        expect(screen.getByText("Home page")).toBeInTheDocument();
    });

    it("restores the page when the browser goes back, and leaves on Discard", async () => {
        const user = userEvent.setup();
        window.location.hash = "#/";
        render(
            <HashRouter>
                <NavigationGuardProvider>
                    {pages}
                    <Link to="/edit">Edit</Link>
                </NavigationGuardProvider>
            </HashRouter>
        );
        await user.click(screen.getByRole("link", {name: "Edit"}));
        await user.type(screen.getByRole("textbox", {name: "Draft"}), "wall");

        window.history.back();

        expect(await screen.findByRole("dialog", {name: "Unsaved changes"})).toBeInTheDocument();
        await waitFor(() => {
            expect(window.location.hash).toBe("#/edit");
        });
        expect(screen.getByRole("textbox", {name: "Draft"})).toHaveValue("wall");

        await user.click(within(unsavedSheet()).getByRole("button", {name: "Stay"}));
        expect(screen.getByRole("textbox", {name: "Draft"})).toHaveValue("wall");

        window.history.back();
        await user.click(within(await screen.findByRole("dialog", {name: "Unsaved changes"})).getByRole("button", {name: "Discard"}));

        expect(await screen.findByText("Home page")).toBeInTheDocument();
        expect(window.location.hash).toBe("#/");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // Chrome calls window listeners in the order they were added, so the guard has to come before the router's
    it("hides a blocked history step from listeners added before the router", async () => {
        const user = userEvent.setup();
        const seen: string[] = [];
        const early = (): void => {
            seen.push(window.location.hash);
        };
        window.addEventListener("popstate", early, {capture: true});
        window.location.hash = "#/";
        render(
            <HashRouter>
                <NavigationGuardProvider>
                    {pages}
                    <Link to="/edit">Edit</Link>
                </NavigationGuardProvider>
            </HashRouter>
        );
        await user.click(screen.getByRole("link", {name: "Edit"}));
        await user.type(screen.getByRole("textbox", {name: "Draft"}), "wall");
        seen.length = 0;

        window.history.back();
        await screen.findByRole("dialog", {name: "Unsaved changes"});

        expect(seen).toEqual([]);
        window.removeEventListener("popstate", early, {capture: true});
    });

    it("also restores the page when it was opened by typing its address", async () => {
        const user = userEvent.setup();
        window.location.hash = "#/";
        render(
            <HashRouter>
                <NavigationGuardProvider>
                    {pages}
                </NavigationGuardProvider>
            </HashRouter>
        );
        // Unlike router navigation, a typed hash creates a history entry without the router's index
        window.location.hash = "#/edit";
        await user.type(await screen.findByRole("textbox", {name: "Draft"}), "wall");

        window.history.back();

        expect(await screen.findByRole("dialog", {name: "Unsaved changes"})).toBeInTheDocument();
        await waitFor(() => {
            expect(window.location.hash).toBe("#/edit");
        });
        expect(screen.getByRole("textbox", {name: "Draft"})).toHaveValue("wall");

        await user.click(within(unsavedSheet()).getByRole("button", {name: "Discard"}));
        expect(await screen.findByText("Home page")).toBeInTheDocument();
        expect(window.location.hash).toBe("#/");
    });
});
