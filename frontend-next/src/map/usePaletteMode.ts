import { useSyncExternalStore } from "react";
import type { PaletteMode } from "@classic/map/utils/types";

const subscribe = (onChange: () => void): (() => void) => {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, {attributes: true, attributeFilter: ["data-theme"]});

    return () => {
        observer.disconnect();
    };
};

const getSnapshot = (): PaletteMode => {
    return document.documentElement.dataset.theme === "light" ? "light" : "dark";
};

export const usePaletteMode = (): PaletteMode => {
    return useSyncExternalStore(subscribe, getSnapshot);
};
