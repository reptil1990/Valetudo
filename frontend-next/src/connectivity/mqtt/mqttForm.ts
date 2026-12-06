import { MQTTConfiguration, MQTTProperties, MQTTStatus } from "@api/types";
import { extractHostFromUrl } from "@classic/utils";
import { StatusTone } from "../Section";
import { deepEqual, isPort, PORT_RANGE, REQUIRED } from "../form/formUtils";

export type MqttField = "host" | "port" | "username" | "certificate" | "key";
export type MqttErrors = Partial<Record<MqttField, string>>;

/*
 * This rather limited set of characters is unfortunately required by Home Assistant.
 * Without Home Assistant, it would be enough to replace [\s+#/]
 *
 * See also: https://www.home-assistant.io/docs/mqtt/discovery/#discovery-topic
 */
const sanitizeStringForMQTT = (value: string, allowSlashes: boolean): string => {
    return value.replace(allowSlashes ? /[^a-zA-Z0-9_\-/]/g : /[^a-zA-Z0-9_-]/g, "");
};

export const sanitizeTopicPrefix = (value: string): string => {
    return value.replace(/^\//, "").replace(/\/$/, "");
};

export const hostInput = (value: string): string => extractHostFromUrl(value);

export const portInput = (value: string): number => parseInt(value);

export const topicPrefixInput = (value: string): string => sanitizeStringForMQTT(value, true).replace(/\/{2,}/g, "/");

export const identifierInput = (value: string): string => sanitizeStringForMQTT(value, false);

// What the robot refuses (its schema wants an integer port from 1 to 65535): blocks saving
export const validateMqtt = (config: MQTTConfiguration): MqttErrors => {
    return isPort(config.connection.port) ? {} : {port: PORT_RANGE};
};

// The old page's required fields: the robot accepts them empty and so did the old page, so they are marked but do not block saving
export const mqttHints = (config: MQTTConfiguration): MqttErrors => {
    const errors: MqttErrors = {};
    const {credentials, clientCertificate} = config.connection.authentication;

    if (config.enabled && config.connection.host === "") {
        errors.host = REQUIRED;
    }
    if (credentials.enabled && credentials.username === "") {
        errors.username = REQUIRED;
    }
    if (clientCertificate.enabled && clientCertificate.certificate === "") {
        errors.certificate = REQUIRED;
    }
    if (clientCertificate.enabled && clientCertificate.key === "") {
        errors.key = REQUIRED;
    }

    return errors;
};

// Redacted secrets ("<redacted>") are sent back as they came; the robot then keeps the stored ones
export const mqttPayload = (config: MQTTConfiguration): MQTTConfiguration => {
    return {
        ...structuredClone(config),
        customizations: {...config.customizations, topicPrefix: sanitizeTopicPrefix(config.customizations.topicPrefix)},
    };
};

const comparable = (config: MQTTConfiguration): MQTTConfiguration => {
    const payload = mqttPayload(config);
    payload.optionalExposedCapabilities = [...payload.optionalExposedCapabilities].sort();

    return payload;
};

export const isMqttModified = (draft: MQTTConfiguration, stored: MQTTConfiguration): boolean => {
    return !deepEqual(comparable(draft), comparable(stored));
};

export const toggleExposedCapability = (list: string[], capability: string, exposed: boolean): string[] => {
    const without = list.filter(entry => entry !== capability);

    return exposed ? [...without, capability] : without;
};

export const topicPreview = (
    config: MQTTConfiguration,
    defaults: MQTTProperties["defaults"]
): { prefix: string, identifier: string } => {
    return {
        prefix: sanitizeTopicPrefix(config.customizations.topicPrefix) || defaults.customizations.topicPrefix,
        identifier: config.identity.identifier || defaults.identity.identifier,
    };
};

export const mqttStateLabel = (state: MQTTStatus["state"]): string => {
    switch (state) {
        case "disconnected":
            return "Disconnected";
        case "ready":
            return "Connected";
        case "init":
            return "Connecting/Reconfiguring";
        case "lost":
        case "alert":
            return "Connection error";
    }
};

export const mqttStateTone = (state: MQTTStatus["state"]): StatusTone => {
    switch (state) {
        case "ready":
            return "ok";
        case "init":
            return "warn";
        case "lost":
        case "alert":
            return "danger";
        default:
            return "neutral";
    }
};
