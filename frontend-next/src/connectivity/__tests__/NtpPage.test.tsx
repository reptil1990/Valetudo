import * as client from "@api/client";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NtpPage from "../NtpPage";
import { renderWithApi, resetResponses, responses } from "./apiMock";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

const config = {enabled: true, server: "valetudo.pool.ntp.org", port: 123, interval: 28_800_000, timeout: 10_000};

const save = (): HTMLElement => screen.getByRole("button", {name: "Save configuration"});

describe("NtpPage", () => {
    beforeEach(() => {
        resetResponses({
            fetchNTPClientConfiguration: config,
            fetchNTPClientStatus: {
                state: {__class: "ValetudoNTPClientSyncedState", timestamp: "2026-12-06T10:00:00Z", offset: -12},
                robotTime: "2026-12-06T10:00:05.000Z",
            },
        });
        vi.mocked(client.sendNTPClientConfiguration).mockClear();
    });

    it("shows the sync state, offset and robot time", async () => {
        renderWithApi(<NtpPage/>);

        expect(await screen.findByText("Time sync successful")).toBeInTheDocument();
        expect(screen.getByText("Offset: -12 ms")).toBeInTheDocument();
        expect(screen.getByText("Current robot time: 2026-12-06T10:00:05.000Z")).toBeInTheDocument();
    });

    it("shows an error state's type and message", async () => {
        responses.fetchNTPClientStatus = {
            state: {__class: "ValetudoNTPClientErrorState", timestamp: "", type: "name_resolution", message: "getaddrinfo ENOTFOUND"},
            robotTime: "2026-12-06T10:00:05.000Z",
        };
        renderWithApi(<NtpPage/>);

        expect(await screen.findByText("Error: name_resolution")).toBeInTheDocument();
        expect(screen.getByText("getaddrinfo ENOTFOUND")).toBeInTheDocument();
    });

    it("shows interval in hours and timeout in seconds and saves them in milliseconds", async () => {
        const user = userEvent.setup();
        renderWithApi(<NtpPage/>);

        const interval = await screen.findByLabelText("Interval (hours)");
        expect(interval).toHaveValue(8);
        expect(screen.getByLabelText("Timeout (seconds)")).toHaveValue(10);
        expect(save()).toBeDisabled();

        await user.clear(interval);
        await user.type(interval, "12");
        await user.clear(screen.getByLabelText("Server"));
        await user.click(screen.getByLabelText("Server"));
        await user.paste("https://pool.ntp.org/x");
        await user.click(save());

        await waitFor(() => expect(vi.mocked(client.sendNTPClientConfiguration).mock.calls[0]?.[0]).toEqual({
            enabled: true, server: "pool.ntp.org", port: 123, interval: 43_200_000, timeout: 10_000,
        }));
    });

    it("blocks saving values outside the old page's bounds", async () => {
        const user = userEvent.setup();
        renderWithApi(<NtpPage/>);

        const timeout = await screen.findByLabelText("Timeout (seconds)");
        await user.clear(timeout);
        await user.type(timeout, "2");

        expect(timeout).toHaveAccessibleDescription("Enter between 5 and 60 seconds");
        expect(save()).toBeDisabled();
    });

    it("disables the fields while NTP is off and saves that", async () => {
        const user = userEvent.setup();
        renderWithApi(<NtpPage/>);

        await user.click(await screen.findByRole("switch", {name: "NTP enabled"}));

        expect(screen.getByLabelText("Server")).toBeDisabled();
        expect(screen.getByLabelText("Port")).toBeDisabled();
        await user.click(save());

        await waitFor(() => expect(vi.mocked(client.sendNTPClientConfiguration).mock.calls[0]?.[0]).toEqual({...config, enabled: false}));
    });
});
