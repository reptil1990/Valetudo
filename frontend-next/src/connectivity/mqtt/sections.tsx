import { MQTTConfiguration, MQTTProperties } from "@api/types";
import React from "react";
import { PasswordField } from "../../components";
import { cx } from "../../components/cx";
import styles from "../connectivity.module.css";
import { Field } from "../form/Field";
import { numberToInput, setIn } from "../form/formUtils";
import { ToggleRow } from "../form/ToggleRow";
import { Section } from "../Section";
import mqttStyles from "./mqtt.module.css";
import {
    hostInput,
    identifierInput,
    MqttErrors,
    portInput,
    toggleExposedCapability,
    topicPrefixInput,
    topicPreview,
} from "./mqttForm";

export interface MqttSectionProps {
    config: MQTTConfiguration;
    onChange: (config: MQTTConfiguration) => void;
    errors: MqttErrors;
}

export const ConnectionSection = ({config, onChange, errors}: MqttSectionProps): React.ReactElement => {
    const set = (path: string[], value: unknown): void => onChange(setIn(config, path, value));
    const tls = config.connection.tls;

    return (
        <Section title="Connection">
            <ToggleRow label="MQTT enabled" checked={config.enabled} onChange={enabled => set(["enabled"], enabled)}/>
            <Field
                label="Host"
                help="The MQTT Broker hostname"
                required
                value={config.connection.host}
                error={errors.host}
                onChange={value => set(["connection", "host"], hostInput(value))}
            />
            <Field
                label="Port"
                help="The MQTT Broker port"
                type="number"
                min={1}
                max={65535}
                required
                value={numberToInput(config.connection.port)}
                error={errors.port}
                onChange={value => set(["connection", "port"], portInput(value))}
            />
            <ToggleRow label="TLS" checked={tls.enabled} onChange={enabled => set(["connection", "tls", "enabled"], enabled)}/>
            {tls.enabled && (
                <div className={styles.nested}>
                    <Field
                        label="CA"
                        help="The optional Certificate Authority to verify the connection with"
                        multiline
                        value={tls.ca}
                        onChange={value => set(["connection", "tls", "ca"], value)}
                    />
                    <ToggleRow
                        label="Ignore certificate errors"
                        checked={tls.ignoreCertificateErrors}
                        onChange={ignore => set(["connection", "tls", "ignoreCertificateErrors"], ignore)}
                    />
                </div>
            )}
        </Section>
    );
};

export const AuthenticationSection = ({config, onChange, errors}: MqttSectionProps): React.ReactElement => {
    const set = (path: string[], value: unknown): void => onChange(setIn(config, ["connection", "authentication", ...path], value));
    const {credentials, clientCertificate} = config.connection.authentication;

    return (
        <Section title="Authentication">
            <div className={styles.divider}>
                <ToggleRow label="Credentials" checked={credentials.enabled} onChange={enabled => set(["credentials", "enabled"], enabled)}/>
                {credentials.enabled && (
                    <div className={styles.nested}>
                        <Field
                            label="Username"
                            help="Username for authentication"
                            required
                            value={credentials.username}
                            error={errors.username}
                            onChange={value => set(["credentials", "username"], value)}
                        />
                        <div className={mqttStyles.withHelp}>
                            <PasswordField
                                label="Password"
                                value={credentials.password}
                                onChange={value => set(["credentials", "password"], value)}
                            />
                            <span className={mqttStyles.help}>Password for authentication</span>
                        </div>
                    </div>
                )}
            </div>
            <div className={styles.divider}>
                <ToggleRow
                    label="Client certificate"
                    checked={clientCertificate.enabled}
                    onChange={enabled => set(["clientCertificate", "enabled"], enabled)}
                />
                {clientCertificate.enabled && (
                    <div className={styles.nested}>
                        <Field
                            label="Certificate"
                            help="The full certificate as a multi-line string"
                            multiline
                            required
                            value={clientCertificate.certificate}
                            error={errors.certificate}
                            onChange={value => set(["clientCertificate", "certificate"], value)}
                        />
                        <Field
                            label="Key"
                            help="The full key as a multi-line string"
                            multiline
                            secret
                            required
                            value={clientCertificate.key}
                            error={errors.key}
                            onChange={value => set(["clientCertificate", "key"], value)}
                        />
                    </div>
                )}
            </div>
        </Section>
    );
};

export const CustomizationsSection = ({config, onChange, defaults}: Omit<MqttSectionProps, "errors"> & {
    defaults: MQTTProperties["defaults"]
}): React.ReactElement => {
    // The old page pointed at the part of the topic the focused field changes
    const [focused, setFocused] = React.useState<"prefix" | "identifier" | null>(null);
    const preview = topicPreview(config, defaults);
    const blur = (): void => setFocused(null);

    return (
        <Section title="Customizations">
            <Field
                label="Topic prefix"
                help="MQTT topic prefix"
                placeholder={defaults.customizations.topicPrefix}
                value={config.customizations.topicPrefix}
                onChange={value => onChange(setIn(config, ["customizations", "topicPrefix"], topicPrefixInput(value)))}
                onFocus={() => setFocused("prefix")}
                onBlur={blur}
            />
            <Field
                label="Identifier"
                help="The machine-readable name of the robot"
                placeholder={defaults.identity.identifier}
                value={config.identity.identifier}
                onChange={value => onChange(setIn(config, ["identity", "identifier"], identifierInput(value)))}
                onFocus={() => setFocused("identifier")}
                onBlur={blur}
            />
            <p className={mqttStyles.previewIntro}>The MQTT Topic structure will look like this:</p>
            <p className={mqttStyles.preview} data-testid="topic-preview">
                <span className={cx(mqttStyles.prefix, focused === "prefix" && mqttStyles.focused)}>{preview.prefix}</span>
                /<wbr/>
                <span className={cx(mqttStyles.identifier, focused === "identifier" && mqttStyles.focused)}>{preview.identifier}</span>
                /<wbr/>BatteryStateAttribute/<wbr/>level
            </p>
        </Section>
    );
};

export const ExposedCapabilitiesSection = ({config, onChange, capabilities}: Omit<MqttSectionProps, "errors"> & {
    capabilities: string[]
}): React.ReactElement => {
    return (
        <Section title="Optionally exposable capabilities">
            {capabilities.map(capability => (
                <ToggleRow
                    key={capability}
                    label={capability}
                    checked={config.optionalExposedCapabilities.includes(capability)}
                    onChange={exposed => onChange({
                        ...config,
                        optionalExposedCapabilities: toggleExposedCapability(config.optionalExposedCapabilities, capability, exposed),
                    })}
                />
            ))}
        </Section>
    );
};
