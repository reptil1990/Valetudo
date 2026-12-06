import React, { MutableRefObject, useEffect, useRef } from "react";
import type { RawMapData } from "@api/RawMapData";
import { cx } from "../components/cx";
import type { MapEngine } from "./engine/MapEngine";
import { useMapEngine } from "./useMapEngine";
import styles from "./InteractiveMap.module.css";

export interface InteractiveMapProps {
    rawMap: RawMapData;
    /** Holds the engine while it exists, null otherwise */
    engineRef?: MutableRefObject<MapEngine | null>;
    /** Called once per engine, after it received the map */
    onReady?: (engine: MapEngine) => void;
    /** Taps only, the page keeps scrolling over the map */
    tapOnly?: boolean;
    className?: string;
}

// A pannable, zoomable map that fills its container; pages drive it through the MapEngine
export const InteractiveMap = ({rawMap, engineRef, onReady, tapOnly = false, className}: InteractiveMapProps): React.ReactElement => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const engine = useMapEngine(canvasRef, rawMap, {interactive: true, tapOnly: tapOnly});
    const onReadyRef = useRef(onReady);

    useEffect(() => {
        onReadyRef.current = onReady;
    });

    useEffect(() => {
        if (engine === null) {
            return;
        }

        if (engineRef !== undefined) {
            engineRef.current = engine;
        }
        onReadyRef.current?.(engine);

        return () => {
            if (engineRef !== undefined && engineRef.current === engine) {
                engineRef.current = null;
            }
        };
    }, [engine, engineRef]);

    return (
        <div className={cx(styles.container, className)}>
            <canvas ref={canvasRef} className={tapOnly ? styles.tapCanvas : styles.canvas}/>
        </div>
    );
};

export default InteractiveMap;
