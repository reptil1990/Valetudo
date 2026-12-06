import * as client from "@api/client";
import { ValetudoEvent } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, resetResponses, responses } from "../../shell/__tests__/appHarness";
import { mockMatchMedia } from "../../test/matchMedia";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("../../shell/__tests__/apiStub");

    return mockClient(await importOriginal());
});

vi.mock("../../pages/HomePage", () => {
    return {
        default: () => <p>Home dashboard</p>,
    };
});

const event = (__class: string, fields: Partial<ValetudoEvent> = {}): ValetudoEvent => {
    return {
        __class: __class,
        id: `${__class}-id`,
        timestamp: new Date(Date.now() - 5 * 60_000).toISOString(),
        processed: false,
        ...fields,
    };
};

const setUp = (events: ValetudoEvent[] | Error): void => {
    responses.fetchCapabilities = [];
    responses.fetchValetudoInformation = {embedded: false, systemId: "abc", welcomeDialogDismissed: true};
    responses.fetchValetudoEvents = events instanceof Error ? () => Promise.reject(events) : events;
    responses.sendValetudoEventInteraction = undefined;
};

const openEvents = async (): Promise<HTMLElement> => {
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", {name: /^Events/}));

    return screen.findByRole("dialog", {name: "Events"});
};

describe("Events", () => {
    beforeEach(() => {
        resetResponses();
        vi.clearAllMocks();
    });

    describe("bell", () => {
        it("floats on phone pages, outside the tab bar, and counts unprocessed events", async () => {
            setUp([event("DustBinFullValetudoEvent"), event("ErrorStateValetudoEvent"), event("MopAttachmentReminderValetudoEvent", {processed: true})]);
            renderApp("/");

            const bell = await screen.findByRole("button", {name: "Events, 2 unprocessed"});
            expect(bell).toHaveTextContent("2");
            expect(bell).toHaveAttribute("title", "Events and Notifications");
            expect(within(screen.getByRole("navigation", {name: "Main"})).queryByRole("button")).not.toBeInTheDocument();
        });

        it("hides the badge when every event is processed", async () => {
            setUp([event("DustBinFullValetudoEvent", {processed: true})]);
            renderApp("/");

            await waitFor(() => {
                expect(client.fetchValetudoEvents).toHaveBeenCalled();
            });
            const bell = await screen.findByRole("button", {name: "Events"});
            expect(bell).toHaveTextContent("");
        });

        it("marks a failed request with \"!\"", async () => {
            setUp(new Error("offline"));
            renderApp("/");

            const bell = await screen.findByRole("button", {name: "Events, could not be loaded"});
            expect(bell).toHaveTextContent("!");
        });

        it("sits in the desktop rail right above More", async () => {
            mockMatchMedia({"(min-width: 750px)": true});
            setUp([event("DustBinFullValetudoEvent")]);
            renderApp("/");

            const nav = await screen.findByRole("navigation", {name: "Main"});
            const bell = await within(nav).findByRole("button", {name: "Events, 1 unprocessed"});
            expect(bell).toHaveTextContent("Events");
            expect(bell).toHaveTextContent("1");

            const more = within(nav).getByRole("link", {name: "More"});
            expect(bell.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
            const items = Array.from(nav.querySelectorAll("a, button"));
            expect(items.indexOf(more)).toBe(items.indexOf(bell) + 1);
        });
    });

    describe("sheet", () => {
        it("says so when there are no events", async () => {
            setUp([]);
            renderApp("/");

            expect(within(await openEvents()).getByText("No events")).toBeInTheDocument();
        });

        it.each([
            [
                "ConsumableDepletedValetudoEvent",
                {type: "brush", subType: "main"},
                "The consumable Main Brush is depleted",
                "Reset",
                "reset",
            ],
            ["ErrorStateValetudoEvent", {message: "Wheel stuck"}, "An error occurred: Wheel stuck", "Dismiss", "ok"],
            ["ErrorStateValetudoEvent", {}, "An error occurred: Unknown error", "Dismiss", "ok"],
            ["PendingMapChangeValetudoEvent", {}, "A map change is pending. Do you want to accept the new map?", "Yes", "yes"],
            ["PendingMapChangeValetudoEvent", {}, "A map change is pending. Do you want to accept the new map?", "No", "no"],
            ["DustBinFullValetudoEvent", {}, "The dust bin is full. Please empty it.", "Dismiss", "ok"],
            ["MopAttachmentReminderValetudoEvent", {}, "The mop is still attached to the robot.", "Dismiss", "ok"],
            ["MissingResourceValetudoEvent", {message: "The map is missing"}, "The map is missing", "Dismiss", "ok"],
            [
                "ValetudoUpdatedValetudoEvent",
                {previousVersion: "2026.08.0", newVersion: "2026.10.0"},
                "Valetudo was successfully updated from '2026.08.0' to '2026.10.0'.",
                "Dismiss",
                "ok",
            ],
            [
                "ValetudoRuntimeErrorValetudoEvent",
                {reason: "OOM"},
                "Valetudo ran into a problem and reincarnated itself. This should never happen.Reason: OOM",
                "Dismiss",
                "ok",
            ],
            [
                "ValetudoRuntimeErrorValetudoEvent",
                {reason: "OOM", description: "Out of memory"},
                "Valetudo ran into a problem and reincarnated itself. This should never happen.Out of memory",
                "Dismiss",
                "ok",
            ],
        ] as Array<[string, Partial<ValetudoEvent>, string, string, string]>)(
            "%s: shows the classic text and sends the classic interaction",
            async (eventClass, fields, text, button, interaction) => {
                const user = userEvent.setup();
                setUp([event(eventClass, fields)]);
                renderApp("/");

                const sheet = await openEvents();
                const item = await within(sheet).findByRole("listitem");
                expect(item).toHaveTextContent(text);
                expect(within(item).getByText("5 minutes ago")).toBeInTheDocument();

                await user.click(within(item).getByRole("button", {name: button}));

                expect(client.sendValetudoEventInteraction).toHaveBeenCalledTimes(1);
                expect(client.sendValetudoEventInteraction).toHaveBeenCalledWith({
                    id: `${eventClass}-id`,
                    interaction: {interaction: interaction},
                });
            }
        );

        it("disables the actions of processed events", async () => {
            setUp([event("PendingMapChangeValetudoEvent", {processed: true})]);
            renderApp("/");

            const item = await within(await openEvents()).findByRole("listitem");
            expect(within(item).getByRole("button", {name: "Yes"})).toBeDisabled();
            expect(within(item).getByRole("button", {name: "No"})).toBeDisabled();
        });

        it("reports depleted consumables without type and unknown event types like the classic UI", async () => {
            setUp([event("ConsumableDepletedValetudoEvent"), event("FancyNewValetudoEvent")]);
            renderApp("/");

            const sheet = await openEvents();
            const [consumable, unknown] = await within(sheet).findAllByRole("listitem");
            expect(consumable).toHaveTextContent("Consumable without type/subType depleted");
            expect(within(consumable).queryByRole("button")).not.toBeInTheDocument();
            expect(unknown).toHaveTextContent("Unknown event type: FancyNewValetudoEvent");
            expect(within(unknown).queryByRole("button")).not.toBeInTheDocument();
        });

        it("updates the list and the badge with the server's answer", async () => {
            const user = userEvent.setup();
            setUp([event("DustBinFullValetudoEvent")]);
            responses.sendValetudoEventInteraction = () => {
                responses.fetchValetudoEvents = [event("DustBinFullValetudoEvent", {processed: true})];
            };
            renderApp("/");

            const sheet = await openEvents();
            await user.click(within(sheet).getByRole("button", {name: "Dismiss"}));

            await waitFor(() => {
                expect(within(sheet).getByRole("button", {name: "Dismiss"})).toBeDisabled();
            });
            expect(screen.getByRole("button", {name: "Events"})).toBeInTheDocument();
        });

        it("refreshes on request", async () => {
            const user = userEvent.setup();
            setUp([]);
            renderApp("/");

            const sheet = await openEvents();
            const calls = vi.mocked(client.fetchValetudoEvents).mock.calls.length;
            await user.click(within(sheet).getByRole("button", {name: "Refresh"}));

            await waitFor(() => {
                expect(vi.mocked(client.fetchValetudoEvents).mock.calls.length).toBe(calls + 1);
            });
        });
    });
});
