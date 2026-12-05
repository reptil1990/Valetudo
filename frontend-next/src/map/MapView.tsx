import { useRef } from "react";
import { useRobotMapQuery } from "@api/hooks";
import type { RawMapData, RawMapDataMetaData } from "@api/RawMapData";
import { useMapRenderer } from "./useMapRenderer";
import { usePaletteMode } from "./usePaletteMode";
import styles from "./MapView.module.css";

export interface MapViewProps {
    interactive?: boolean;
    className?: string;
}

// The backend sets this flag on its placeholder map, but the shared type does not declare it
type MetaDataWithDefaultFlag = RawMapDataMetaData & { defaultMap?: boolean };

const MapCanvas = ({rawMap, interactive}: { rawMap: RawMapData, interactive: boolean }): React.ReactElement => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const paletteMode = usePaletteMode();

    useMapRenderer(canvasRef, rawMap, {interactive: interactive, paletteMode: paletteMode});

    return (
        <canvas
            ref={canvasRef}
            className={interactive ? `${styles.canvas} ${styles.interactive}` : styles.canvas}
        />
    );
};

const MapView = ({interactive = false, className}: MapViewProps): React.ReactElement => {
    const {data: rawMap, isError, refetch} = useRobotMapQuery();

    let content: React.ReactElement;

    if (rawMap === undefined) {
        if (isError) {
            content = (
                <div className={styles.message}>
                    <span>Couldn&apos;t load map</span>
                    <button
                        type="button"
                        className={styles.retry}
                        onClick={() => {
                            void refetch();
                        }}
                    >
                        Retry
                    </button>
                </div>
            );
        } else {
            content = <div className={styles.loading} data-testid="map-loading"/>;
        }
    } else if ((rawMap.metaData as MetaDataWithDefaultFlag).defaultMap === true) {
        content = <div className={styles.message}>No map yet</div>;
    } else {
        // A fresh canvas per mode, because the touch handler cannot be detached from a canvas
        content = <MapCanvas key={interactive ? "interactive" : "static"} rawMap={rawMap} interactive={interactive}/>;
    }

    return (
        <div className={className ? `${styles.container} ${className}` : styles.container}>
            {content}
        </div>
    );
};

export default MapView;
