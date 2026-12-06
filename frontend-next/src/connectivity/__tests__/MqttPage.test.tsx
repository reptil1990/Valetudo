import * as client from "@api/client";
import { MQTTConfiguration } from "@api/types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MqttPage from "../MqttPage";
import { renderWithApi, resetResponses, responses } from "./apiMock";
import { storedMqtt } from "./fixtures";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("./apiMock");

    return mockClient(await importOriginal());
});

const status = {
    state: "ready",
    stats: {
        messages: {count: {received: 12, sent: 345}, bytes: {received: 2048, sent: 1536}},
        connection: {connects: 2, disconnects: 1, reconnects: 3, errors: 4},
    },
};

const properties = {
    defaults: {identity: {identifier: "ExampleRobot"}, customizations: {topicPrefix: "valetudo"}},
    optionalExposableCapabilities: ["SpeakerVolumeControlCapability", "SpeakerTestCapability"],
};

const sent = (): MQTTConfiguration => vi.mocked(client.sendMQTTConfiguration).mock.calls[0]?.[0] as MQTTConfiguration;

const save = (): HTMLElement => screen.getByRole("button", {name: "Save configuration"});

const renderPage = async (): Promise<void> => {
    renderWithApi(<MqttPage/>);
    await screen.findByLabelText("Host");
};

describe("MqttPage", () => {
    beforeEach(() => {
        resetResponses({
            fetchMQTTConfiguration: storedMqtt(),
            fetchMQTTStatus: status,
            fetchMQTTProperties: properties,
        });
        vi.mocked(client.sendMQTTConfiguration).mockClear();
    });

    it("shows the connection state and the statistics", async () => {
        await renderPage();

        expect(await screen.findByText("Connected")).toBeInTheDocument();
        const messages = screen.getByRole("region", {name: "Message Statistics"});
        expect(within(messages).getByText("345")).toBeInTheDocument();
        expect(within(messages).getByText("1.50 KiB")).toBeInTheDocument();
        expect(within(messages).getByText("2.00 KiB")).toBeInTheDocument();
        const connection = screen.getByRole("region", {name: "Connection Statistics"});
        expect(within(connection).getByText("Reconnects").nextSibling).toHaveTextContent("3");
    });

    it("loads the stored values and keeps Save disabled until something changes", async () => {
        await renderPage();

        expect(screen.getByLabelText("Host")).toHaveValue("broker.lan");
        expect(screen.getByLabelText("Port")).toHaveValue(1883);
        expect(screen.getByRole("switch", {name: "MQTT enabled"})).toHaveAttribute("aria-checked", "true");
        expect(screen.getByLabelText("Topic prefix")).toHaveAttribute("placeholder", "valetudo");
        expect(screen.getByLabelText("Identifier")).toHaveAttribute("placeholder", "ExampleRobot");
        expect(save()).toBeDisabled();
        expect(screen.getByRole("button", {name: "Reset"})).toBeDisabled();
    });

    it("marks an empty host while MQTT is enabled but saves it, as the robot and the old page accept it", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.clear(screen.getByLabelText("Host"));

        expect(screen.getByLabelText("Host")).toHaveAccessibleDescription(expect.stringContaining("This field is required"));
        expect(save()).toBeEnabled();

        await user.click(screen.getByRole("switch", {name: "MQTT enabled"}));
        expect(screen.getByLabelText("Host")).not.toHaveAccessibleDescription(expect.stringContaining("This field is required"));
    });

    it("saves an IPv6 broker address", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.clear(screen.getByLabelText("Host"));
        await user.type(screen.getByLabelText("Host"), "fd00::1");
        await user.click(save());

        await waitFor(() => expect(sent().connection.host).toBe("fd00::1"));
    });

    it("blocks saving with a port out of range", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.clear(screen.getByLabelText("Port"));
        await user.type(screen.getByLabelText("Port"), "70000");

        expect(screen.getByLabelText("Port")).toHaveAccessibleDescription(expect.stringContaining("Enter a port between 1 and 65535"));
        expect(save()).toBeDisabled();
    });

    it("marks username, certificate and key only while their group is enabled, without blocking", async () => {
        const user = userEvent.setup();
        await renderPage();

        expect(screen.queryByLabelText("Certificate")).not.toBeInTheDocument();
        await user.click(screen.getByRole("switch", {name: "Client certificate"}));
        expect(screen.getByLabelText("Certificate")).toHaveAccessibleDescription(expect.stringContaining("This field is required"));
        expect(screen.getByLabelText("Key")).toHaveAccessibleDescription(expect.stringContaining("This field is required"));
        expect(save()).toBeEnabled();

        await user.type(screen.getByLabelText("Certificate"), "CERT");
        await user.click(screen.getByRole("button", {name: "Edit key"}));
        await user.type(screen.getByLabelText("Key"), "KEY");
        expect(screen.getByLabelText("Certificate")).not.toHaveAccessibleDescription(expect.stringContaining("This field is required"));

        await user.clear(screen.getByLabelText("Username"));
        expect(screen.getByLabelText("Username")).toHaveAccessibleDescription(expect.stringContaining("This field is required"));
        expect(save()).toBeEnabled();
    });

    it("sanitises what is typed and saves the old page's payload", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.clear(screen.getByLabelText("Topic prefix"));
        await user.type(screen.getByLabelText("Topic prefix"), "/my home//vac#/");
        expect(screen.getByLabelText("Topic prefix")).toHaveValue("/myhome/vac/");
        expect(screen.getByTestId("topic-preview")).toHaveTextContent("myhome/vac/robot/BatteryStateAttribute/level");

        await user.clear(screen.getByLabelText("Identifier"));
        await user.type(screen.getByLabelText("Identifier"), "my/bot");
        expect(screen.getByLabelText("Identifier")).toHaveValue("mybot");

        await user.clear(screen.getByLabelText("Host"));
        // Typed character by character, the host filter would drop each "/" as it arrives
        await user.click(screen.getByLabelText("Host"));
        await user.paste("mqtt://10.0.0.2/");

        await user.click(screen.getByRole("switch", {name: "TLS"}));
        await user.type(screen.getByLabelText("CA"), "CA-CERT");
        await user.click(screen.getByRole("switch", {name: "Ignore certificate errors"}));
        await user.click(screen.getByRole("switch", {name: "SpeakerTestCapability"}));

        await user.click(save());

        const expected = storedMqtt();
        expected.connection.host = "10.0.0.2";
        expected.connection.tls = {enabled: true, ca: "CA-CERT", ignoreCertificateErrors: true};
        expected.customizations.topicPrefix = "myhome/vac";
        expected.identity.identifier = "mybot";
        expected.optionalExposedCapabilities = ["SpeakerVolumeControlCapability", "SpeakerTestCapability"];
        await waitFor(() => expect(sent()).toEqual(expected));
    });

    it("keeps redacted secrets as they came from the robot", async () => {
        const user = userEvent.setup();
        await renderPage();

        expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
        await user.click(screen.getByRole("switch", {name: "SpeakerVolumeControlCapability"}));
        await user.click(save());

        await waitFor(() => expect(sent().connection.authentication.credentials).toEqual({
            enabled: true, username: "<redacted>", password: "<redacted>",
        }));
        expect(sent().optionalExposedCapabilities).toEqual([]);
    });

    it("resets to the loaded values", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.type(screen.getByLabelText("Host"), "x");
        expect(save()).toBeEnabled();

        await user.click(screen.getByRole("button", {name: "Reset"}));

        expect(screen.getByLabelText("Host")).toHaveValue("broker.lan");
        expect(save()).toBeDisabled();
    });

    it("is clean again after a change was undone", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.click(screen.getByRole("switch", {name: "TLS"}));
        expect(save()).toBeEnabled();
        await user.click(screen.getByRole("switch", {name: "TLS"}));
        expect(save()).toBeDisabled();
    });

    it("asks before leaving with unsaved changes", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.type(screen.getByLabelText("Host"), "x");
        await user.click(screen.getByRole("link", {name: "Elsewhere"}));

        const sheet = await screen.findByRole("dialog", {name: "Unsaved changes"});
        await user.click(within(sheet).getByRole("button", {name: "Discard"}));
        expect(await screen.findByText("Somewhere else")).toBeInTheDocument();
    });

    it("leaves without asking when nothing changed", async () => {
        const user = userEvent.setup();
        await renderPage();

        await user.click(screen.getByRole("link", {name: "Elsewhere"}));
        expect(await screen.findByText("Somewhere else")).toBeInTheDocument();
    });

    describe("client key", () => {
        const KEY = ["-----BEGIN PRIVATE KEY-----", "MIIEvQIBADANBgkqhkiG9w0BAQEFAASC", "-----END PRIVATE KEY-----"].join("\n");

        const renderWithKey = async (key: string): Promise<void> => {
            const stored = storedMqtt();
            stored.connection.authentication.clientCertificate = {enabled: true, certificate: "CERT", key: key};
            responses.fetchMQTTConfiguration = stored;
            await renderPage();
        };

        it("keeps the key out of the page until it is shown", async () => {
            const user = userEvent.setup();
            await renderWithKey(KEY);

            expect(screen.getByLabelText("Key")).toHaveTextContent("•••••• (86 characters)");
            expect(document.body.innerHTML).not.toContain("MIIEvQIBADANBgkqhkiG9w0BAQEFAASC");
            expect(screen.queryByRole("textbox", {name: "Key"})).not.toBeInTheDocument();

            await user.click(screen.getByRole("button", {name: "Show key"}));

            expect(screen.getByRole("textbox", {name: "Key"})).toHaveValue(KEY);
            expect(screen.getByRole("textbox", {name: "Key"})).toHaveAttribute("readonly");

            await user.click(screen.getByRole("button", {name: "Hide key"}));

            expect(document.body.innerHTML).not.toContain("MIIEvQIBADANBgkqhkiG9w0BAQEFAASC");
        });

        it("only puts the key into an editable field on request", async () => {
            const user = userEvent.setup();
            await renderWithKey(KEY);

            await user.click(screen.getByRole("button", {name: "Edit key"}));
            const field = screen.getByRole("textbox", {name: "Key"});
            expect(field).toHaveFocus();
            expect(field).not.toHaveAttribute("readonly");

            await user.clear(field);
            await user.type(field, "NEW-KEY");
            await user.click(screen.getByRole("button", {name: "Hide key"}));

            expect(screen.getByLabelText("Key")).toHaveTextContent("•••••• (7 characters)");
            expect(document.body.innerHTML).not.toContain("NEW-KEY");

            await user.click(save());
            await waitFor(() => expect(sent().connection.authentication.clientCertificate.key).toBe("NEW-KEY"));
        });

        it("says that a stored key is kept on the robot", async () => {
            await renderWithKey("<redacted>");

            expect(screen.getByLabelText("Key")).toHaveTextContent("•••••• (stored on the robot)");
        });
    });

    it("hides the optional capabilities when the robot has none", async () => {
        responses.fetchMQTTProperties = {...properties, optionalExposableCapabilities: []};
        await renderPage();

        expect(screen.queryByRole("region", {name: "Optionally exposable capabilities"})).not.toBeInTheDocument();
    });
});
