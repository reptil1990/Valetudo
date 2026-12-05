import { RefObject } from "react";
import type { RawMapData } from "@api/RawMapData";
import type { PaletteMode } from "@classic/map/utils/types";
import { useMapEngine } from "./useMapEngine";

export interface MapRendererOptions {
    interactive: boolean;
    paletteMode: PaletteMode;
}

// The map of MapView: the engine without anything driving selection or structures
export const useMapRenderer = (
    canvasRef: RefObject<HTMLCanvasElement | null>,
    rawMap: RawMapData,
    options: MapRendererOptions
): void => {
    useMapEngine(canvasRef, rawMap, options);
};
