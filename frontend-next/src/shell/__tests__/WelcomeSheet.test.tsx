import * as client from "@api/client";
import { Capability } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp, resetResponses, responses } from "./appHarness";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiStub");

    return mockClient(await importOriginal());
});

vi.mock("../../pages/HomePage", () => {
    return {
        default: () => <p>Home dashboard</p>,
    };
});

const setUp = (capabilities: Capability[], welcomeDialogDismissed: boolean): void => {
    responses.fetchCapabilities = capabilities;
    responses.fetchValetudoInformation = {embedded: true, systemId: "abc", welcomeDialogDismissed: welcomeDialogDismissed};
    responses.fetchValetudoEvents = [];
};

const findWelcome = (): Promise<HTMLElement> => {
    return screen.findByRole("dialog", {name: "Welcome to Valetudo"});
};

describe("WelcomeSheet", () => {
    beforeEach(() => {
        resetResponses();
        vi.clearAllMocks();
    });

    it("greets on the first run with the classic text", async () => {
        setUp([], false);
        renderApp("/");

        const dialog = await findWelcome();
        expect(within(dialog).getByText("It looks like it might be the first time that you're using Valetudo on this robot.")).toBeInTheDocument();
        expect(within(dialog).getByText("the robot is docked")).toBeInTheDocument();
        expect(within(dialog).getByText("all areas you don't want it to go are blocked off")).toBeInTheDocument();
        expect(within(dialog).getByRole("link", {name: "consider donating"})).toHaveAttribute("href", "https://github.com/sponsors/Hypfer");
        expect(within(dialog).getByText(/Now, please enjoy your cloud-free robot :\)/)).toBeInTheDocument();
    });

    it("stays away once it was dismissed", async () => {
        setUp([], true);
        renderApp("/");

        expect(await screen.findByText("Home dashboard")).toBeInTheDocument();
        await waitFor(() => {
            expect(client.fetchValetudoInformation).toHaveBeenCalled();
        });
        expect(screen.queryByRole("dialog", {name: "Welcome to Valetudo"})).not.toBeInTheDocument();
    });

    it("hides for now without telling the robot", async () => {
        const user = userEvent.setup();
        setUp([], false);
        renderApp("/");

        await user.click(within(await findWelcome()).getByRole("button", {name: "Hide"}));

        expect(screen.queryByRole("dialog", {name: "Welcome to Valetudo"})).not.toBeInTheDocument();
        expect(client.sendDismissWelcomeDialogAction).not.toHaveBeenCalled();
    });

    it("is dismissed for good with \"Do not show again\"", async () => {
        const user = userEvent.setup();
        setUp([], false);
        responses.sendDismissWelcomeDialogAction = () => {
            responses.fetchValetudoInformation = {embedded: true, systemId: "abc", welcomeDialogDismissed: true};
        };
        renderApp("/");

        await user.click(within(await findWelcome()).getByRole("button", {name: "Do not show again"}));

        await waitFor(() => {
            expect(screen.queryByRole("dialog", {name: "Welcome to Valetudo"})).not.toBeInTheDocument();
        });
        expect(client.sendDismissWelcomeDialogAction).toHaveBeenCalledTimes(1);
    });

    it("offers the persistent map switch and asks before turning it off", async () => {
        const user = userEvent.setup();
        setUp([Capability.PersistentMapControl], false);
        responses.fetchPersistentMapState = {enabled: false};
        renderApp("/");

        const dialog = await findWelcome();
        const persistent = await within(dialog).findByRole("switch", {name: "Persistent maps"});
        expect(within(dialog).getByText("Store a persistent map")).toBeInTheDocument();
        await waitFor(() => {
            expect(persistent).toBeEnabled();
        });

        responses.sendPersistentMapEnabled = () => {
            responses.fetchPersistentMapState = {enabled: true};
        };
        await user.click(persistent);
        expect(client.sendPersistentMapEnabled).toHaveBeenCalledWith(true);
        await waitFor(() => {
            expect(within(dialog).getByRole("switch", {name: "Persistent maps"})).toHaveAttribute("aria-checked", "true");
        });
        await waitFor(() => {
            expect(within(dialog).getByRole("switch", {name: "Persistent maps"})).toBeEnabled();
        });

        await user.click(within(dialog).getByRole("switch", {name: "Persistent maps"}));
        const confirm = await screen.findByRole("dialog", {name: "Disable persistent maps?"});
        expect(within(confirm).getByText(/This will delete the currently stored map\./)).toBeInTheDocument();
        expect(client.sendPersistentMapEnabled).toHaveBeenCalledTimes(1);

        await user.click(within(confirm).getByRole("button", {name: "Yes"}));
        expect(client.sendPersistentMapEnabled).toHaveBeenLastCalledWith(false);
        expect(await findWelcome()).toBeInTheDocument();
    });

    it("starts a mapping pass after confirmation", async () => {
        const user = userEvent.setup();
        setUp([Capability.MappingPass, Capability.BasicControl], false);
        responses.sendStartMappingPass = undefined;
        renderApp("/");

        const dialog = await findWelcome();
        expect(within(dialog).queryByText("Full Cleanup")).not.toBeInTheDocument();
        const row = within(dialog).getByRole("group", {name: "Mapping Pass"});
        expect(within(row).getByText("Create a new map")).toBeInTheDocument();

        await user.click(within(row).getByRole("button", {name: "Go"}));
        const confirm = await screen.findByRole("dialog", {name: "Start mapping pass?"});
        expect(within(confirm).getByText("Do you really want to start a mapping pass?")).toBeInTheDocument();
        expect(client.sendStartMappingPass).not.toHaveBeenCalled();

        await user.click(within(confirm).getByRole("button", {name: "Yes"}));
        expect(client.sendStartMappingPass).toHaveBeenCalledTimes(1);
    });

    it("offers a full cleanup when there is no mapping pass", async () => {
        const user = userEvent.setup();
        setUp([Capability.BasicControl], false);
        responses.sendBasicControlCommand = undefined;
        responses.fetchStateAttributes = [];
        renderApp("/");

        const row = within(await findWelcome()).getByRole("group", {name: "Full Cleanup"});
        await user.click(within(row).getByRole("button", {name: "Go"}));

        const confirm = await screen.findByRole("dialog", {name: "Start full cleanup?"});
        expect(within(confirm).getByText(
            "The robot needs to return to the dock on its own to save the newly created map. Do not interfere with the cleanup or else it won't be saved."
        )).toBeInTheDocument();
        await user.click(within(confirm).getByRole("button", {name: "Yes"}));

        expect(client.sendBasicControlCommand).toHaveBeenCalledWith("start");
    });

    it("cancelling a confirmation returns to the welcome sheet without a request", async () => {
        const user = userEvent.setup();
        setUp([Capability.MappingPass], false);
        renderApp("/");

        await user.click(within(within(await findWelcome()).getByRole("group", {name: "Mapping Pass"})).getByRole("button", {name: "Go"}));
        await user.click(within(await screen.findByRole("dialog", {name: "Start mapping pass?"})).getByRole("button", {name: "Cancel"}));

        expect(await findWelcome()).toBeInTheDocument();
        expect(client.sendStartMappingPass).not.toHaveBeenCalled();
    });
});
