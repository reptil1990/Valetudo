import { vi } from "vitest";

type Response = unknown | ((...args: unknown[]) => unknown);

// What each mocked client function answers; a function is called with the request's arguments
export const responses: Record<string, Response> = {};

// Client functions not listed in `responses` either fail (like on a robot in AP mode) or never settle
export const unlisted: { mode: "fail" | "hang" } = {mode: "hang"};

export const resetResponses = (): void => {
    for (const key of Object.keys(responses)) {
        delete responses[key];
    }
    unlisted.mode = "hang";
};

export const mockClient = (original: Record<string, unknown>): Record<string, unknown> => {
    const mocked: Record<string, unknown> = {...original};

    for (const [name, value] of Object.entries(original)) {
        if (typeof value !== "function" || !/^(fetch|send|update|delete|subscribe)/.test(name)) {
            continue;
        }

        if (name.startsWith("subscribe")) {
            mocked[name] = vi.fn(() => () => undefined);
            continue;
        }

        mocked[name] = vi.fn(async (...args: unknown[]) => {
            if (name in responses) {
                const response = responses[name];

                return typeof response === "function" ? response(...args) : response;
            }
            if (unlisted.mode === "fail") {
                throw new Error(`${name} failed`);
            }

            return new Promise(() => undefined);
        });
    }

    return mocked;
};
