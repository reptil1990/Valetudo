import { RawMapData, RawMapLayerType } from "@api/RawMapData";
import React from "react";
import type { MapEngine } from "../engine/MapEngine";

export interface SegmentSelection {
    /** In the order the rooms were tapped */
    selected: string[];
    apply: (ids: string[]) => void;
}

// While active, a tapped room is added to the selection or taken out of it
export const useSegmentSelection = (
    engine: MapEngine | null,
    rawMap: RawMapData | undefined,
    active: boolean,
    showOrder: boolean
): SegmentSelection => {
    const [selected, setSelected] = React.useState<string[]>([]);

    const apply = React.useCallback((ids: string[]) => {
        engine?.setSelectedSegments(ids, showOrder);
        setSelected(ids);
    }, [engine, showOrder]);

    React.useEffect(() => {
        if (engine === null) {
            return;
        }

        engine.setSelectedSegments(engine.getSelectedSegments(), showOrder);
    }, [engine, showOrder]);

    React.useEffect(() => {
        if (engine === null || !active) {
            return;
        }

        return engine.on("tap-segment", id => {
            const current = engine.getSelectedSegments();

            apply(current.includes(id) ? current.filter(s => {
                return s !== id;
            }) : [...current, id]);
        });
    }, [engine, active, apply]);

    // Like the classic map, rooms that disappeared with a map update are no longer selected
    React.useEffect(() => {
        if (engine === null || rawMap === undefined) {
            return;
        }

        const existing = rawMap.layers.filter(l => {
            return l.type === RawMapLayerType.Segment;
        }).map(l => {
            return l.metaData.segmentId;
        });
        const current = engine.getSelectedSegments();
        const kept = current.filter(id => {
            return existing.includes(id);
        });

        if (kept.length !== current.length) {
            apply(kept);
        }
    }, [engine, rawMap, apply]);

    return {selected: selected, apply: apply};
};
