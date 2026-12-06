import { HTTPBasicAuthConfiguration } from "@api/types";
import { REQUIRED } from "../form/formUtils";

export const EMPTY_PASSWORD = "Saving without a password replaces the stored one with an empty password";

export const enablesAuth = (draft: HTTPBasicAuthConfiguration, stored: HTTPBasicAuthConfiguration): boolean => {
    return draft.enabled && !stored.enabled;
};

// The robot refuses to switch basic auth on without a password
export const validateAuth = (config: HTTPBasicAuthConfiguration, stored: HTTPBasicAuthConfiguration): { password?: string } => {
    return enablesAuth(config, stored) && config.password === "" ? {password: REQUIRED} : {};
};

/*
 * The robot never sends the stored password back. Saving an enabled basic auth with the field left empty is accepted
 * (as on the old page) but stores an empty password, so the page says so without blocking it.
 */
export const authHints = (config: HTTPBasicAuthConfiguration, stored: HTTPBasicAuthConfiguration): { password?: string } => {
    return config.enabled && stored.enabled && config.password === "" ? {password: EMPTY_PASSWORD} : {};
};

export const authPayload = (config: HTTPBasicAuthConfiguration): HTTPBasicAuthConfiguration => {
    return {
        enabled: config.enabled,
        username: config.username,
        password: config.password,
    };
};
