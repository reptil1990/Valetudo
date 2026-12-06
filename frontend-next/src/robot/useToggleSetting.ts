export interface ToggleSettingQuery {
    data?: { enabled: boolean };
}

export interface ToggleSettingMutation {
    mutate: (enable: boolean) => void;
    isPending: boolean;
    variables?: boolean;
}

export interface ToggleSetting {
    checked: boolean;
    disabled: boolean;
    onChange: (checked: boolean) => void;
}

// For a capability's `{enabled}` query and its `(enable: boolean)` mutation. While sending, the switch shows the
// requested state; afterwards it shows the server's again, which is the old one when the request failed.
export const useToggleSetting = (query: ToggleSettingQuery, mutation: ToggleSettingMutation): ToggleSetting => {
    const serverValue = query.data?.enabled;
    const sending = mutation.isPending && mutation.variables !== undefined;

    return {
        checked: sending ? mutation.variables === true : serverValue === true,
        disabled: serverValue === undefined || mutation.isPending,
        onChange: enable => mutation.mutate(enable),
    };
};
