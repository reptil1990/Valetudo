import { ValetudoWifiNetwork, WifiConfiguration, WifiStatus } from "@api/types";

export interface WifiDraft {
    ssid: string;
    password: string;
}

export const emptyWifiDraft: WifiDraft = {ssid: "", password: ""};

export const validateWifi = (draft: WifiDraft): boolean => draft.ssid !== "" && draft.password !== "";

export const wifiPayload = (draft: WifiDraft): WifiConfiguration => {
    return {
        ssid: draft.ssid,
        credentials: {
            type: "wpa2_psk",
            typeSpecificSettings: {
                password: draft.password,
            },
        },
    };
};

// Adapted from https://android.stackexchange.com/a/176325 Android 7.1.2; an unknown signal counts as full
export const signalLevel = (signal: number | undefined): 0 | 1 | 2 | 3 | 4 => {
    if (signal === undefined || signal >= -55) {
        return 4;
    } else if (signal >= -66) {
        return 3;
    } else if (signal >= -77) {
        return 2;
    } else if (signal >= -88) {
        return 1;
    }

    return 0;
};

export interface ScanResult {
    ssid: string;
    signal: number | undefined;
}

// One entry per SSID (hidden networks dropped), strongest first, as on the old provisioning page
export const scanResults = (networks: ValetudoWifiNetwork[]): ScanResult[] => {
    const bySsid = new Map<string, ScanResult>();

    networks.forEach(network => {
        if (network.details.ssid) {
            bySsid.set(network.details.ssid, {ssid: network.details.ssid, signal: network.details.signal});
        }
    });

    return [...bySsid.values()].sort((a, b) => (b.signal ?? -999) - (a.signal ?? -999));
};

export const wifiStateLabel = (status: WifiStatus): string => {
    switch (status.state) {
        case "connected":
            return status.details.ssid ?? "Unknown SSID";
        case "not_connected":
            return "Not connected";
        case "unknown":
            return "Unknown";
    }
};
