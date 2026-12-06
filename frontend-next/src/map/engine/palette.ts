import type { LayerColorOverrides } from "@classic/map/MapLayerManagerUtils";
import type { PaletteMode } from "@classic/map/utils/types";

export interface MapPalette {
    /** The page background (`--bg`) the map is drawn over */
    background: string;
    floor: string;
    /** The background colour, so that walls read as a gap between the rooms */
    wall: string;
    path: string;
    pathOpacity: number;
    segments: string[];
}

// The colours of the Glass surface; the four-colour solver hands them out
const SEGMENT_COLORS = ["#4f8cff", "#2fd0a5", "#a78bfa", "#ffb057", "#ff7eb6"];

export const MAP_PALETTES: Record<PaletteMode, MapPalette> = {
    light: {
        background: "#e9eef5",
        floor: "#6b82a6",
        wall: "#e9eef5",
        path: "#ffffff",
        pathOpacity: 0.8,
        segments: SEGMENT_COLORS,
    },
    dark: {
        background: "#080b12",
        floor: "#5d7aa6",
        wall: "#080b12",
        path: "#ffffff",
        pathOpacity: 0.8,
        segments: SEGMENT_COLORS,
    },
};

export const LAYER_COLORS: LayerColorOverrides = {
    segments: {light: MAP_PALETTES.light.segments, dark: MAP_PALETTES.dark.segments},
    floor: {light: MAP_PALETTES.light.floor, dark: MAP_PALETTES.dark.floor},
    wall: {light: MAP_PALETTES.light.wall, dark: MAP_PALETTES.dark.wall},
};

export const SEGMENT_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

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
