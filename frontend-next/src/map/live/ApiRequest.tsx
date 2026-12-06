import { valetudoAPI } from "@api/client";
import { useMQTTConfigurationQuery, useMQTTPropertiesQuery } from "@api/hooks";
import React from "react";
import { CapsuleButton, IntegrationHelpSheet } from "../../components";
import type { IntegrationRequest } from "./integrationRequests";
import { LongPressHandlers, useLongPress } from "./useLongPress";

const restEndpoint = (request: IntegrationRequest): string => {
    const url = new URL(`${valetudoAPI.defaults.baseURL}/robot/capabilities/${request.capability}`, window.location.href);

    return `PUT ${url.href}`;
};

// Mounted only while open, so the MQTT configuration is fetched only when someone asks for it
const ApiRequestSheet = ({request, onClose}: { request: IntegrationRequest, onClose: () => void }): React.ReactElement => {
    const config = useMQTTConfigurationQuery();
    const properties = useMQTTPropertiesQuery();

    // Empty values fall back to the defaults, as in the backend's MqttController
    const prefix = config.data?.customizations.topicPrefix || properties.data?.defaults.customizations.topicPrefix;
    const identifier = config.data?.identity.identifier || properties.data?.defaults.identity.identifier;
    const topic = prefix && identifier ? `${prefix}/${identifier}/${request.capability}/${request.mqttProperty}/set` : undefined;
    const loading = config.isPending || properties.isPending;

    return (
        <IntegrationHelpSheet
            open
            onClose={onClose}
            helperText={request.helperText}
            coordinatesWarning={request.coordinatesWarning}
            restEndpoint={restEndpoint(request)}
            mqttTopic={topic}
            mqttTopicError={topic === undefined && !loading}
            payload={request.payload}
        />
    );
};

export interface ApiRequest {
    /** Spread onto the start button */
    pressHandlers: LongPressHandlers;
    /** Call first in the start button's onClick; true means the click ended a long press and must not start anything */
    isLongPressClick: (event: React.MouseEvent) => boolean;
    show: () => void;
    available: boolean;
    sheet: React.ReactNode;
}

// The classic "long-press the start button to see the request" feature; build returns undefined while nothing is selected
export const useApiRequest = (build: () => IntegrationRequest | undefined, available: boolean): ApiRequest => {
    const [request, setRequest] = React.useState<IntegrationRequest | null>(null);
    const buildRef = React.useRef(build);

    React.useEffect(() => {
        buildRef.current = build;
    });

    // The payload is taken when the sheet opens, like the classic dialog
    const show = React.useCallback(() => {
        const built = buildRef.current();

        if (built !== undefined) {
            setRequest(built);
        }
    }, []);

    const longPress = useLongPress(show);

    return {
        pressHandlers: longPress.handlers,
        isLongPressClick: longPress.consumeClick,
        show: show,
        available: available,
        sheet: request !== null && (
            <ApiRequestSheet
                request={request}
                onClose={() => {
                    setRequest(null);
                }}
            />
        ),
    };
};

export const ApiRequestButton = ({request, size}: { request: ApiRequest, size?: "md" | "lg" }): React.ReactElement => {
    return (
        <CapsuleButton
            size={size}
            aria-label="Show API request"
            aria-haspopup="dialog"
            title="Show API request"
            disabled={!request.available}
            onClick={request.show}
        >
            API
        </CapsuleButton>
    );
};
