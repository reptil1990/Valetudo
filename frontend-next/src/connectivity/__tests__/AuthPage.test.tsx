import * as client from "@api/client";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuthPage from "../AuthPage";
import { renderWithApi, resetResponses, responses } from "./apiMock";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

const save = (): HTMLElement => screen.getByRole("button", {name: "Save configuration"});

describe("AuthPage", () => {
    beforeEach(() => {
        resetResponses({
            fetchHTTPBasicAuthConfiguration: {enabled: false, username: "valetudo", password: ""},
        });
        vi.mocked(client.sendHTTPBasicAuthConfiguration).mockClear();
    });

    it("disables the credentials while basic auth is off", async () => {
        renderWithApi(<AuthPage/>);

        expect(await screen.findByLabelText("Username")).toBeDisabled();
        expect(screen.getByLabelText("Password")).toBeDisabled();
        expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    });

    it("needs a password to switch basic auth on", async () => {
        const user = userEvent.setup();
        renderWithApi(<AuthPage/>);

        await user.click(await screen.findByRole("switch", {name: "HTTP Basic Auth enabled"}));

        expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("This field is required");
        expect(save()).toBeDisabled();
    });

    it("asks before switching basic auth on and sends nothing when cancelled", async () => {
        const user = userEvent.setup();
        renderWithApi(<AuthPage/>);

        await user.click(await screen.findByRole("switch", {name: "HTTP Basic Auth enabled"}));
        await user.type(screen.getByLabelText("Password"), "s3cret");
        await user.click(save());

        const sheet = screen.getByRole("dialog", {name: "Enable HTTP Basic Auth?"});
        await user.click(within(sheet).getByRole("button", {name: "Cancel"}));
        expect(client.sendHTTPBasicAuthConfiguration).not.toHaveBeenCalled();

        await user.click(save());
        await user.click(within(screen.getByRole("dialog", {name: "Enable HTTP Basic Auth?"})).getByRole("button", {name: "Yes"}));

        await waitFor(() => expect(vi.mocked(client.sendHTTPBasicAuthConfiguration).mock.calls[0]?.[0]).toEqual({
            enabled: true, username: "valetudo", password: "s3cret",
        }));
    });

    it("switches basic auth off without asking", async () => {
        const user = userEvent.setup();
        responses.fetchHTTPBasicAuthConfiguration = {enabled: true, username: "valetudo", password: ""};
        renderWithApi(<AuthPage/>);

        await user.click(await screen.findByRole("switch", {name: "HTTP Basic Auth enabled"}));
        await user.click(save());

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        await waitFor(() => expect(vi.mocked(client.sendHTTPBasicAuthConfiguration).mock.calls[0]?.[0]).toEqual({
            enabled: false, username: "valetudo", password: "",
        }));
    });

    it("changes the username of an enabled basic auth with a new password", async () => {
        const user = userEvent.setup();
        responses.fetchHTTPBasicAuthConfiguration = {enabled: true, username: "valetudo", password: ""};
        renderWithApi(<AuthPage/>);

        await user.type(await screen.findByLabelText("Username"), "2");
        await user.type(screen.getByLabelText("Password"), "pw");
        await user.click(save());

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        await waitFor(() => expect(vi.mocked(client.sendHTTPBasicAuthConfiguration).mock.calls[0]?.[0]).toEqual({
            enabled: true, username: "valetudo2", password: "pw",
        }));
    });

    it("warns but does not block saving an enabled basic auth without a password, as the old page allowed", async () => {
        const user = userEvent.setup();
        responses.fetchHTTPBasicAuthConfiguration = {enabled: true, username: "valetudo", password: ""};
        renderWithApi(<AuthPage/>);

        expect(await screen.findByLabelText("Password")).not.toHaveAccessibleDescription(expect.stringContaining("empty password"));
        await user.type(screen.getByLabelText("Username"), "2");

        expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(expect.stringContaining("empty password"));
        await user.click(save());

        await waitFor(() => expect(vi.mocked(client.sendHTTPBasicAuthConfiguration).mock.calls[0]?.[0]).toEqual({
            enabled: true, username: "valetudo2", password: "",
        }));
    });
});
