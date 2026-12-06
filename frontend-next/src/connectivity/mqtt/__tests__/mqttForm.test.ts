import { describe, expect, it } from "vitest";
import {
    hostInput,
    identifierInput,
    isMqttModified,
    mqttHints,
    mqttPayload,
    mqttStateLabel,
    portInput,
    sanitizeTopicPrefix,
    toggleExposedCapability,
    topicPrefixInput,
    topicPreview,
    validateMqtt,
} from "../mqttForm";
import { storedMqtt } from "../../__tests__/fixtures";

describe("MQTT input processing", () => {
    it("reduces a pasted URL to its host", () => {
        expect(hostInput("mqtts://broker.lan:8883/path")).toBe("broker.lan:8883");
        expect(hostInput(" broker.lan ")).toBe("broker.lan");
    });

    it.each(["broker.lan", "192.168.1.10", "fd00::1", "[fd00::1]", "broker-1.home.arpa"])("keeps the host %s", host => {
        expect(hostInput(host)).toBe(host);
    });

    it("parses the port as an integer and keeps an empty field as NaN", () => {
        expect(portInput("8883")).toBe(8883);
        expect(portInput("")).toBeNaN();
    });

    it("allows only Home Assistant safe characters and single slashes in the topic prefix", () => {
        expect(topicPrefixInput("my home/vacuum #1+")).toBe("myhome/vacuum1");
        expect(topicPrefixInput("a//b")).toBe("a/b");
        expect(topicPrefixInput("a///b")).toBe("a/b");
    });

    it("allows no slashes in the identifier", () => {
        expect(identifierInput("Robo rock/S5_1-a")).toBe("RoborockS5_1-a");
    });

    it("strips one leading and one trailing slash from the topic prefix", () => {
        expect(sanitizeTopicPrefix("/valetudo/home/")).toBe("valetudo/home");
    });
});

describe("validateMqtt", () => {
    it("accepts the stored configuration", () => {
        expect(validateMqtt(storedMqtt())).toEqual({});
    });

    it.each([NaN, 0, 65536, 1.5])("rejects the port %s, which the robot refuses", port => {
        const config = storedMqtt();
        config.connection.port = port;
        expect(validateMqtt(config).port).toBe("Enter a port between 1 and 65535");
    });

    it.each([1, 1883, 65535])("accepts the port %s", port => {
        const config = storedMqtt();
        config.connection.port = port;
        expect(validateMqtt(config)).toEqual({});
    });

    it("accepts what the robot and the old page accept: empty fields, long and unusual values", () => {
        const config = storedMqtt();
        config.connection.host = "";
        config.connection.authentication.credentials = {enabled: true, username: "", password: "p@ss wörd \"';#/\\".repeat(40)};
        config.connection.authentication.clientCertificate = {enabled: true, certificate: "", key: ""};
        config.connection.tls = {enabled: true, ca: "", ignoreCertificateErrors: false};
        config.customizations.topicPrefix = "";
        config.identity.identifier = "";
        expect(validateMqtt(config)).toEqual({});
    });
});

describe("mqttHints", () => {
    it("marks an empty host while MQTT is enabled, like the old page's required field", () => {
        const config = storedMqtt();
        config.connection.host = "";
        expect(mqttHints(config).host).toBe("This field is required");

        config.enabled = false;
        expect(mqttHints(config).host).toBeUndefined();
    });

    it("marks an empty username while credentials are enabled", () => {
        const config = storedMqtt();
        config.connection.authentication.credentials.username = "";
        expect(mqttHints(config).username).toBe("This field is required");

        config.connection.authentication.credentials.enabled = false;
        expect(mqttHints(config).username).toBeUndefined();
    });

    it("does not mark an empty password", () => {
        const config = storedMqtt();
        config.connection.authentication.credentials.password = "";
        expect(mqttHints(config)).toEqual({});
    });

    it("marks certificate and key while the client certificate is enabled", () => {
        const config = storedMqtt();
        config.connection.authentication.clientCertificate.enabled = true;
        expect(mqttHints(config)).toEqual({certificate: "This field is required", key: "This field is required"});
    });
});

describe("mqttPayload", () => {
    it("sanitises the topic prefix and leaves the stored configuration untouched", () => {
        const config = storedMqtt();
        config.customizations.topicPrefix = "/home/";

        expect(mqttPayload(config).customizations.topicPrefix).toBe("home");
        expect(config.customizations.topicPrefix).toBe("/home/");
    });

    it("sends redacted secrets back unchanged so the robot keeps the stored ones", () => {
        const payload = mqttPayload(storedMqtt());

        expect(payload.connection.authentication.credentials).toEqual({enabled: true, username: "<redacted>", password: "<redacted>"});
        expect(payload).toEqual(storedMqtt());
    });
});

describe("isMqttModified", () => {
    it("is false for an unchanged copy", () => {
        expect(isMqttModified(storedMqtt(), storedMqtt())).toBe(false);
    });

    it("is true after any field changed", () => {
        const config = storedMqtt();
        config.connection.tls.ignoreCertificateErrors = true;
        expect(isMqttModified(config, storedMqtt())).toBe(true);
    });

    it("is false when a change was undone", () => {
        let list = toggleExposedCapability(storedMqtt().optionalExposedCapabilities, "SpeakerVolumeControlCapability", false);
        list = toggleExposedCapability(list, "SpeakerVolumeControlCapability", true);
        expect(isMqttModified({...storedMqtt(), optionalExposedCapabilities: list}, storedMqtt())).toBe(false);
    });

    it("ignores the slashes the payload strips anyway", () => {
        const config = storedMqtt();
        config.customizations.topicPrefix = "valetudo/";
        expect(isMqttModified(config, storedMqtt())).toBe(false);
    });

    it("sees a port that was cleared", () => {
        const config = storedMqtt();
        config.connection.port = NaN;
        expect(isMqttModified(config, storedMqtt())).toBe(true);
    });
});

describe("toggleExposedCapability", () => {
    it("adds and removes without mutating the list", () => {
        const list = ["A"];
        expect(toggleExposedCapability(list, "B", true)).toEqual(["A", "B"]);
        expect(toggleExposedCapability(list, "A", false)).toEqual([]);
        expect(toggleExposedCapability(list, "A", true)).toEqual(["A"]);
        expect(list).toEqual(["A"]);
    });
});

describe("topicPreview", () => {
    const defaults = {identity: {identifier: "ExampleRobot"}, customizations: {topicPrefix: "valetudo"}};

    it("shows the sanitised values", () => {
        const config = storedMqtt();
        config.customizations.topicPrefix = "/home/";
        expect(topicPreview(config, defaults)).toEqual({prefix: "home", identifier: "robot"});
    });

    it("falls back to the defaults", () => {
        const config = storedMqtt();
        config.customizations.topicPrefix = "/";
        config.identity.identifier = "";
        expect(topicPreview(config, defaults)).toEqual({prefix: "valetudo", identifier: "ExampleRobot"});
    });
});

describe("mqttStateLabel", () => {
    it.each([
        ["disconnected", "Disconnected"],
        ["ready", "Connected"],
        ["init", "Connecting/Reconfiguring"],
        ["lost", "Connection error"],
        ["alert", "Connection error"],
    ] as const)("%s → %s", (state, label) => {
        expect(mqttStateLabel(state)).toBe(label);
    });
});
