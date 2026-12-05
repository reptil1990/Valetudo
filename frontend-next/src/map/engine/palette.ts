import type { LayerColorOverrides } from "@classic/map/MapLayerManagerUtils";
import type { PaletteMode } from "@classic/map/utils/types";

export interface MapPalette {
    /** The page background (`--bg`) the map is drawn over */
    background: string;
    floor: string;
    wall: string;
    /** Fixed by the shared PathDrawer */
    path: string;
    segments: string[];
}

export const MAP_PALETTES: Record<PaletteMode, MapPalette> = {
    light: {
        background: "#e9eef5",
        floor: "#6b82a6",
        wall: "#52678a",
        path: "#ffffff",
        segments: ["#16877d", "#1f76c0", "#7656c9", "#a76b00", "#428a30", "#c4512f", "#b5457a", "#6f7a1a"],
    },
    dark: {
        background: "#080b12",
        floor: "#5d7aa6",
        wall: "#465c7d",
        path: "#000000",
        segments: ["#3aa89e", "#4c97d8", "#9580d9", "#d4a24a", "#68b05a", "#d97a66", "#cc78a0", "#a8b052"],
    },
};

export const LAYER_COLORS: LayerColorOverrides = {
    segments: {light: MAP_PALETTES.light.segments, dark: MAP_PALETTES.dark.segments},
    floor: {light: MAP_PALETTES.light.floor, dark: MAP_PALETTES.dark.floor},
    wall: {light: MAP_PALETTES.light.wall, dark: MAP_PALETTES.dark.wall},
};

export const relativeLuminance = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map(i => {
        const channel = parseInt(hex.slice(i, i + 2), 16) / 255;

        return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    });

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastRatio = (a: string, b: string): number => {
    const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => {
        return y - x;
    });

    return (lighter + 0.05) / (darker + 0.05);
};
