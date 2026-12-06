import { HTTPBasicAuthConfiguration } from "@api/types";
import { REQUIRED } from "../form/formUtils";

/*
 * The robot never sends the stored password back, so an enabled basic auth needs it typed again on every save.
 * Without one the robot would store an empty password, or refuse switching basic auth on.
 */
export const validateAuth = (config: HTTPBasicAuthConfiguration): { password?: string } => {
    return config.enabled && config.password === "" ? {password: REQUIRED} : {};
};

export const enablesAuth = (draft: HTTPBasicAuthConfiguration, stored: HTTPBasicAuthConfiguration): boolean => {
    return draft.enabled && !stored.enabled;
};

export const authPayload = (config: HTTPBasicAuthConfiguration): HTTPBasicAuthConfiguration => {
    return {
        enabled: config.enabled,
        username: config.username,
        password: config.password,
    };
};
