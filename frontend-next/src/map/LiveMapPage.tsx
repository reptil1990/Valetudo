import { useRobotMapQuery } from "@api/hooks";
import React from "react";
import type { MapEngine } from "./engine/MapEngine";
import InteractiveMap from "./InteractiveMap";
import styles from "./LiveMapPage.module.css";

// Placeholder until the live map page exists: tapping rooms only toggles their selection
const wireRoomSelection = (engine: MapEngine): void => {
    engine.on("tap-segment", id => {
        const selected = engine.getSelectedSegments();

        engine.setSelectedSegments(
            selected.includes(id) ? selected.filter(s => s !== id) : [...selected, id],
            true
        );
    });
};

const LiveMapPage = (): React.ReactElement => {
    const {data: rawMap} = useRobotMapQuery();

    return (
        <div className={styles.page}>
            {rawMap !== undefined && <InteractiveMap rawMap={rawMap} onReady={wireRoomSelection}/>}
        </div>
    );
};

export default LiveMapPage;
