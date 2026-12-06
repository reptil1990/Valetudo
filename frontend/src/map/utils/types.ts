export type PointCoordinates = {
    x: number;
    y: number;
}

export type PaletteMode = "light" | "dark";

/** Fixed colours ("#rrggbb") per segment id, replacing the automatic ones */
export type SegmentColorOverrides = Record<string, string>;
