import * as client from "@api/client";
import { screen, waitFor, within } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithApi, resetResponses, responses } from "../../../robot/options/__tests__/apiMock";
import AboutPage from "../../AboutPage";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("../../../robot/options/__tests__/apiMock");

    return mockClient(await importOriginal());
});

const FORK_NOTICE = "This is an unofficial fork of Valetudo. It is not affiliated with or endorsed by the Valetudo project. Please do not ask the upstream project for support with this fork.";

describe("AboutPage", () => {
    beforeEach(() => {
        resetResponses();
        responses.fetchValetudoVersionInformation = {release: "2026.10.0-r2", commit: "f2e818b6"};
    });

    it("shows the logo, the version and the fork notice", async () => {
        renderWithApi(<AboutPage/>, []);

        expect(screen.getByRole("heading", {name: "About Valetudo", level: 1})).toBeInTheDocument();
        expect(screen.getByRole("img", {name: "Valetudo"})).toBeInTheDocument();

        const notice = screen.getByRole("note");
        expect(notice).toHaveAttribute("data-variant", "info");
        expect(notice).toHaveTextContent(FORK_NOTICE);

        const version = screen.getByRole("region", {name: "Version"});
        await waitFor(() => expect(within(version).getByText("2026.10.0-r2")).toBeInTheDocument());
        expect(within(version).getByText("f2e818b6")).toBeInTheDocument();
        expect(client.fetchValetudoVersionInformation).toHaveBeenCalled();
    });

    it("shows credits and license from the classic about text", async () => {
        renderWithApi(<AboutPage/>, []);

        expect(await screen.findByText(/Valetudo is made, managed, maintained and more by me/)).toBeInTheDocument();
        const license = screen.getByRole("region", {name: "License"});
        expect(await within(license).findByRole("link", {name: "the Apache-2.0 license"})).toHaveAttribute("href", "https://github.com/Hypfer/Valetudo/blob/master/LICENSE");
        expect(within(license).getByText(/Just be nice, please/)).toBeInTheDocument();
    });
});
