import { RefObject, useEffect, useState } from "react";
import { useMapCustomizationsQuery } from "@api/hooks";
import type { RawMapData } from "@api/RawMapData";
import type { PaletteMode } from "@classic/map/utils/types";
import { MapEngine } from "./engine/MapEngine";
import { usePaletteMode } from "./usePaletteMode";

export interface MapEngineHookOptions {
    /** Default: true */
    interactive?: boolean;
    /** Default: false */
    tapOnly?: boolean;
    /** Default: the document's theme */
    paletteMode?: PaletteMode;
}

// Runs a MapEngine on the canvas while the component is mounted; null until the canvas exists
export const useMapEngine = (
    canvasRef: RefObject<HTMLCanvasElement | null>,
    rawMap: RawMapData,
    options: MapEngineHookOptions = {}
): MapEngine | null => {
    const interactive = options.interactive ?? true;
    const tapOnly = options.tapOnly ?? false;
    const documentPaletteMode = usePaletteMode();
    const paletteMode = options.paletteMode ?? documentPaletteMode;
    const [engine, setEngine] = useState<MapEngine | null>(null);
    const {data: customizations} = useMapCustomizationsQuery();
    const segmentColors = customizations?.segmentColors;

    useEffect(() => {
        const canvas = canvasRef.current;

        if (canvas === null) {
            return;
        }

        const instance = new MapEngine(canvas, {interactive: interactive, tapOnly: tapOnly});
        setEngine(instance);

        return () => {
            instance.destroy();
        };
    }, [canvasRef, interactive, tapOnly]);

    // Before setMap, so that the first render already uses the right palette
    useEffect(() => {
        engine?.setPalette(paletteMode);
    }, [engine, paletteMode]);

    // Also before setMap; until the colours have loaded, every room keeps its automatic colour
    useEffect(() => {
        if (segmentColors !== undefined && segmentColors !== null && typeof segmentColors === "object") {
            engine?.setSegmentColors(segmentColors);
        }
    }, [engine, segmentColors]);

    useEffect(() => {
        engine?.setMap(rawMap);
    }, [engine, rawMap]);

    return engine;
};
