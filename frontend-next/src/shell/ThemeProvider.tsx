import React from "react";
import { useMediaQuery } from "./useMediaQuery";

export type ThemeMode = "light" | "dark";
export type ThemeSetting = ThemeMode | "auto";

interface ThemeContextValue {
    mode: ThemeMode;
    setting: ThemeSetting;
    setSetting: (setting: ThemeSetting) => void;
}

// Shared with the classic UI, which stores JSON-encoded "light" or "dark" here
const STORAGE_KEY = "palette-mode";

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

const readSetting = (): ThemeSetting => {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
        return "auto";
    }

    try {
        const value = JSON.parse(raw);

        return value === "light" || value === "dark" ? value : "auto";
    } catch {
        return "auto";
    }
};

export const ThemeProvider = ({children}: { children: React.ReactNode }): React.ReactElement => {
    const [setting, setSettingState] = React.useState<ThemeSetting>(readSetting);
    const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
    const mode: ThemeMode = setting === "auto" ? (prefersDark ? "dark" : "light") : setting;

    React.useLayoutEffect(() => {
        document.documentElement.setAttribute("data-theme", mode);
    }, [mode]);

    const setSetting = React.useCallback((next: ThemeSetting) => {
        // Removing the key for auto lets the classic UI fall back to the system preference as well
        if (next === "auto") {
            window.localStorage.removeItem(STORAGE_KEY);
        } else {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        }
        setSettingState(next);
    }, []);

    const value = React.useMemo(() => {
        return {mode: mode, setting: setting, setSetting: setSetting};
    }, [mode, setting, setSetting]);

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextValue => {
    const context = React.useContext(ThemeContext);
    if (context === null) {
        throw new Error("useTheme must be used inside ThemeProvider");
    }

    return context;
};
