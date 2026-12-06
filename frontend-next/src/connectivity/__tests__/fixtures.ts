import { MQTTConfiguration } from "@api/types";

export const storedMqtt = (): MQTTConfiguration => {
    return {
        enabled: true,
        connection: {
            host: "broker.lan",
            port: 1883,
            tls: {enabled: false, ca: "", ignoreCertificateErrors: false},
            authentication: {
                credentials: {enabled: true, username: "<redacted>", password: "<redacted>"},
                clientCertificate: {enabled: false, certificate: "", key: ""},
            },
        },
        identity: {identifier: "robot"},
        customizations: {topicPrefix: "valetudo"},
        optionalExposedCapabilities: ["SpeakerVolumeControlCapability"],
    };
};
