import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SnackbarProvider } from "notistack";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IntegrationHelpSheet, IntegrationHelpSheetProps } from "../IntegrationHelpSheet";
import { Toast } from "../Toast";

const PAYLOAD = JSON.stringify({action: "goto", coordinates: {x: 1, y: 2}}, null, 2);

const renderSheet = (props: Partial<IntegrationHelpSheetProps> = {}): { onClose: ReturnType<typeof vi.fn> } => {
    const onClose = vi.fn();

    render(
        <SnackbarProvider Components={{default: Toast, success: Toast, error: Toast, warning: Toast, info: Toast}}>
            <IntegrationHelpSheet
                open
                onClose={onClose}
                helperText="To trigger a &quot;Go To&quot; via MQTT or REST, simply use this payload."
                coordinatesWarning={false}
                restEndpoint="PUT http://robot/api/v2/robot/capabilities/GoToLocationCapability"
                mqttTopic="valetudo/robot/GoToLocationCapability/go/set"
                payload={PAYLOAD}
                {...props}
            />
        </SnackbarProvider>
    );

    return {onClose: onClose};
};

const setClipboard = (clipboard: unknown, secure: boolean): void => {
    Object.defineProperty(navigator, "clipboard", {value: clipboard, configurable: true});
    Object.defineProperty(window, "isSecureContext", {value: secure, configurable: true});
};

describe("IntegrationHelpSheet", () => {
    afterEach(() => {
        setClipboard(undefined, false);
        vi.restoreAllMocks();
    });

    it("shows the classic dialog's title, helper text, REST endpoint, MQTT topic and payload", () => {
        renderSheet();

        const dialog = screen.getByRole("dialog", {name: "Connect with other applications"});
        expect(within(dialog).getByText("To trigger a \"Go To\" via MQTT or REST, simply use this payload.")).toBeInTheDocument();
        expect(within(dialog).getByText("PUT http://robot/api/v2/robot/capabilities/GoToLocationCapability")).toBeInTheDocument();
        expect(within(dialog).getByText("valetudo/robot/GoToLocationCapability/go/set")).toBeInTheDocument();
        expect(within(dialog).getByTestId("integration-payload").textContent).toBe(PAYLOAD);
        expect(within(dialog).queryByRole("note")).not.toBeInTheDocument();
    });

    it("warns that coordinates can become invalid when asked to", () => {
        renderSheet({coordinatesWarning: true});

        expect(screen.getByRole("note")).toHaveTextContent(
            "Please note that the coordinates displayed here can become invalid if the underlying map changes."
        );
    });

    it("says while the MQTT topic is loading", () => {
        renderSheet({mqttTopic: undefined});
        expect(screen.getByText("Loading…")).toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Copy MQTT topic"})).toBeDisabled();
    });

    it("says when the MQTT topic could not be loaded", () => {
        renderSheet({mqttTopic: undefined, mqttTopicError: true});
        expect(screen.getByText("Couldn't load the MQTT configuration")).toBeInTheDocument();
    });

    it("copies with the Clipboard API and confirms with a toast", async () => {
        const writeText = vi.fn(() => Promise.resolve());
        setClipboard({writeText: writeText}, true);
        renderSheet();

        await userEvent.click(screen.getByRole("button", {name: "Copy payload"}));
        expect(writeText).toHaveBeenLastCalledWith(PAYLOAD);
        expect(await screen.findByText("Copied to clipboard")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", {name: "Copy MQTT topic"}));
        expect(writeText).toHaveBeenLastCalledWith("valetudo/robot/GoToLocationCapability/go/set");

        await userEvent.click(screen.getByRole("button", {name: "Copy REST endpoint"}));
        expect(writeText).toHaveBeenLastCalledWith("PUT http://robot/api/v2/robot/capabilities/GoToLocationCapability");
    });

    it("selects the text when the Clipboard API is unavailable", async () => {
        setClipboard(undefined, false);
        Object.defineProperty(document, "execCommand", {value: vi.fn(() => false), configurable: true});
        renderSheet();

        await userEvent.click(screen.getByRole("button", {name: "Copy payload"}));

        expect(window.getSelection()?.toString()).toBe(PAYLOAD);
        expect(await screen.findByText("Selected. Copy it with your device's copy command.")).toBeInTheDocument();
    });

    it("closes from its close button", async () => {
        const {onClose} = renderSheet();

        await act(async () => {
            await userEvent.click(screen.getByRole("button", {name: "Close"}));
        });

        expect(onClose).toHaveBeenCalled();
    });
});
