import { useMapSegmentationPropertiesQuery, useRobotMapQuery } from "@api/hooks";
import { Capability } from "@api/types";
import React from "react";
import { Link } from "react-router-dom";
import { Icon, Tile } from "../components";
import { cx } from "../components/cx";
import type { MapEngine } from "../map/engine/MapEngine";
import InteractiveMap from "../map/InteractiveMap";
import SegmentActions from "../map/live/SegmentActions";
import { useSegmentSelection } from "../map/live/useSegmentSelection";
import MapView from "../map/MapView";
import { isPlaceholderMap } from "../map/placeholderMap";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import styles from "./dashboard.module.css";

const MapHeader = (): React.ReactElement => {
    return (
        <div className={styles.mapHeader}>
            <span className={styles.mapLabel}>Map</span>
            <Link to="/map" className={styles.openMap}>
                <Icon name="expand" size={18}/>
                Open map
            </Link>
        </div>
    );
};

// Rooms are picked right here; on phones only by tapping, so that the page still scrolls over the map
const RoomPickerMapTile = ({desktop}: { desktop: boolean }): React.ReactElement => {
    const {data: rawMap} = useRobotMapQuery();
    const {data: properties} = useMapSegmentationPropertiesQuery();
    const [engine, setEngine] = React.useState<MapEngine | null>(null);
    const {selected, apply} = useSegmentSelection(engine, rawMap, true, properties?.customOrderSupport ?? false);

    // MapView shows the loading, error and "no map yet" states
    const map = rawMap !== undefined && !isPlaceholderMap(rawMap) ?
        <InteractiveMap rawMap={rawMap} onReady={setEngine} tapOnly={!desktop}/> :
        <MapView interactive={desktop}/>;
    const actions = selected.length > 0 && (
        <SegmentActions
            segments={selected}
            compact={!desktop}
            onClear={() => {
                apply([]);
            }}
        />
    );

    if (desktop) {
        return (
            <section className={styles.mapPanel} aria-label="Map">
                <MapHeader/>
                <div className={cx(styles.mapArea, styles.pickerArea)}>
                    {map}
                    {actions && <div className={styles.mapActions}>{actions}</div>}
                </div>
            </section>
        );
    }

    return (
        <Tile span={2}>
            <section className={styles.mapPicker} aria-label="Map">
                <MapHeader/>
                <div className={styles.mapPhonePicker}>{map}</div>
                {actions}
            </section>
        </Tile>
    );
};

export const MapTile = ({desktop = false}: { desktop?: boolean }): React.ReactElement => {
    // Same query as MapView, so this reads the shared cache
    const {data: rawMap, isError} = useRobotMapQuery();
    const [segmentation] = useCapabilitiesSupported(Capability.MapSegmentation);

    if (segmentation) {
        return <RoomPickerMapTile desktop={desktop}/>;
    }

    if (desktop) {
        return (
            <section className={styles.mapPanel} aria-label="Map">
                <MapHeader/>
                <div className={styles.mapArea}>
                    <MapView interactive/>
                </div>
            </section>
        );
    }

    const tile = (
        <Tile title="Map" span={2}>
            <div className={styles.mapPhone}>
                <MapView interactive={false}/>
            </div>
        </Tile>
    );

    // MapView then shows its own Retry button, which must not end up inside a link
    if (rawMap === undefined && isError) {
        return tile;
    }

    return (
        <Link to="/map" aria-label="Open map" className={cx(styles.tileLink, styles.span2)}>
            {tile}
        </Link>
    );
};
