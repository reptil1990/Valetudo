import React from "react";
import { useNavigationGuard } from "../../shell/NavigationGuard";
import { deepEqual } from "./formUtils";

export interface SettingsForm<T> {
    /** The edited values, or the loaded ones while nothing was edited; undefined until loaded */
    value: T | undefined;
    update: (next: T) => void;
    dirty: boolean;
    reset: () => void;
}

const differs = (draft: unknown, stored: unknown): boolean => !deepEqual(draft, stored);

/*
 * Holds a draft only once the user edits something, so the form follows the loaded values (and their refetches)
 * until then. Leaving the page while dirty asks first.
 */
export const useSettingsForm = <T>(
    stored: T | undefined,
    isModified: (draft: T, stored: T) => boolean = differs
): SettingsForm<T> => {
    const [draft, setDraft] = React.useState<{ value: T } | null>(null);

    const dirty = draft !== null && stored !== undefined && isModified(draft.value, stored);

    useNavigationGuard(() => dirty);

    const update = React.useCallback((next: T) => {
        setDraft({value: next});
    }, []);

    const reset = React.useCallback(() => {
        setDraft(null);
    }, []);

    return {
        value: draft !== null ? draft.value : stored,
        update: update,
        dirty: dirty,
        reset: reset,
    };
};
