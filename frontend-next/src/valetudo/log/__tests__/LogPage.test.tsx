import * as client from "@api/client";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithApi, resetResponses, responses } from "../../../robot/options/__tests__/apiMock";
import LogPage from "../../LogPage";

const sse = vi.hoisted(() => ({listener: undefined as ((data: string) => void) | undefined}));

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("../../../robot/options/__tests__/apiMock");

    return {
        ...mockClient(await importOriginal()),
        subscribeToLogMessages: (listener: (data: string) => void) => {
            sse.listener = listener;

            return () => {
                sse.listener = undefined;
            };
        },
    };
});

const LOG = [
    "[2026-12-06T10:00:00.000Z] [INFO] Valetudo starting",
    "[2026-12-06T10:00:01.000Z] [WARN] Something odd",
    "[2026-12-06T10:00:02.000Z] [ERROR] MQTT connection failed",
    "[2026-12-06T10:00:03.000Z] [TRACE] trace message",
    "[2026-12-06T10:00:04.000Z] [DEBUG] debug message",
].join("\n");

const renderPage = (): void => {
    renderWithApi(<LogPage/>, []);
};

const logLines = (): HTMLElement[] => within(screen.getByRole("log")).queryAllByTestId("log-line");

describe("LogPage", () => {
    beforeEach(() => {
        resetResponses();
        responses.fetchValetudoLog = LOG;
        responses.fetchValetudoLogLevel = {current: "info", presets: ["trace", "debug", "info", "warn", "error"]};
        vi.mocked(client.sendValetudoLogLevel).mockClear();
    });

    it("shows every log line with its timestamp and level", async () => {
        renderPage();

        expect(screen.getByRole("heading", {name: "Log", level: 1})).toBeInTheDocument();
        await waitFor(() => expect(logLines()).toHaveLength(5));

        const first = logLines()[0];
        expect(first).toHaveTextContent("2026-12-06T10:00:00.000Z");
        expect(first).toHaveTextContent("info");
        expect(first).toHaveTextContent("Valetudo starting");
        expect(logLines().map(line => line.getAttribute("data-level"))).toEqual(["info", "warn", "error", "trace", "debug"]);
    });

    it("filters by content and level", async () => {
        const user = userEvent.setup();
        renderPage();
        await waitFor(() => expect(logLines()).toHaveLength(5));

        const filter = screen.getByLabelText("Filter");
        expect(filter).toHaveAttribute("placeholder", "Filter…");

        await user.type(filter, "mqtt");
        expect(logLines()).toHaveLength(1);
        expect(logLines()[0]).toHaveTextContent("MQTT connection failed");

        await user.clear(filter);
        await user.type(filter, "warn");
        expect(logLines().map(line => line.getAttribute("data-level"))).toEqual(["warn"]);

        await user.clear(filter);
        expect(logLines()).toHaveLength(5);
    });

    it("appends streamed log messages", async () => {
        renderPage();
        await waitFor(() => expect(logLines()).toHaveLength(5));
        expect(sse.listener).toBeDefined();

        act(() => {
            sse.listener?.("[2026-12-06T10:00:05.000Z] [INFO] streamed line");
        });

        await waitFor(() => expect(logLines()).toHaveLength(6));
        expect(logLines()[5]).toHaveTextContent("streamed line");
    });

    it("shows the current level and sends the chosen one", async () => {
        const user = userEvent.setup();
        renderPage();

        const levelButton = await screen.findByRole("button", {name: "info"});
        expect(screen.getByRole("group", {name: "Current Level"})).toContainElement(levelButton);

        responses.fetchValetudoLogLevel = {current: "debug", presets: ["trace", "debug", "info", "warn", "error"]};
        await user.click(levelButton);
        const sheet = screen.getByRole("dialog", {name: "Current Level"});
        expect(within(sheet).getAllByRole("button", {pressed: false}).map(button => button.textContent)).toEqual(["trace", "debug", "warn", "error"]);
        await user.click(within(sheet).getByRole("button", {name: "debug"}));

        expect(client.sendValetudoLogLevel).toHaveBeenCalledWith({level: "debug"});
        expect(await screen.findByRole("button", {name: "debug"})).toBeInTheDocument();
    });

    it("reloads log and level on refresh", async () => {
        const user = userEvent.setup();
        renderPage();
        await waitFor(() => expect(logLines()).toHaveLength(5));
        vi.mocked(client.fetchValetudoLog).mockClear();
        vi.mocked(client.fetchValetudoLogLevel).mockClear();

        await user.click(screen.getByRole("button", {name: "Refresh"}));

        await waitFor(() => expect(client.fetchValetudoLog).toHaveBeenCalledTimes(1));
        expect(client.fetchValetudoLogLevel).toHaveBeenCalledTimes(1);
    });

    it("reports a failed log request", async () => {
        vi.mocked(client.fetchValetudoLog).mockRejectedValueOnce(new Error("offline"));
        renderPage();

        expect(await screen.findByText("Error loading log")).toBeInTheDocument();
    });
});
