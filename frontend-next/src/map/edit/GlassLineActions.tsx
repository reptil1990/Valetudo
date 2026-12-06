import { useGlassLinesMutation, useUnfilteredMapQuery } from "@api/hooks";
import type { RawMapData } from "@api/RawMapData";
import type { GlassLine } from "@api/types";
import ClientStructure from "@classic/map/structures/client_structures/ClientStructure";
import React from "react";
import { CapsuleButton } from "../../components";
import type { MapEngine } from "../engine/MapEngine";
import { computeGlassFilter, GlassFilterResult } from "../glass/glassLineFilter";
import { GlassPreviewOverlay } from "../glass/GlassPreviewOverlay";
import { Converter, glassLinesPayload } from "./editStructures";
import { StructureActions, StructureEditingProps } from "./StructureActions";
import styles from "./EditActions.module.css";

export const NOT_CLOSED_TEXT = "This line does not close the opening: the area behind is still reachable around it.";

const squareMetres = (cm2: number): string => (cm2 / 10000).toFixed(1);

export const glassStatusText = (lineCount: number, result: GlassFilterResult | undefined): string => {
    if (lineCount === 0) {
        return "Add a line on every mirror, window or glass door. What the robot saw through it is removed from the map.";
    }
    if (result === undefined) {
        return "Loading the map…";
    }
    if (!result.hasStart) {
        return "The map has neither a dock nor a robot position to start from, so nothing is removed.";
    }
    if (result.removedArea > 0) {
        return `${squareMetres(result.removedArea)} m² of ${squareMetres(result.totalArea)} m² lie behind ${lineCount === 1 ? "the line" : "the lines"} and are removed from the map.`;
    }

    return NOT_CLOSED_TEXT;
};

const prefersReducedMotion = (): boolean => {
    return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

export interface GlassLineActionsProps extends Omit<StructureEditingProps, "count" | "docked"> {
    engine: MapEngine | null;
    structures: ClientStructure[];
    toCm: Converter;
    linesState: "pending" | "error" | "success";
    /** Counts how often the lines were (re)loaded; a loaded set of lines shows the end state without the preview */
    loadCount: number;
    onRetryLines: () => void;
    /** Receives the payload key of what was saved */
    onSaved: (key: string) => void;
    /** Receives the map without the saved lines applied once it has loaded, and undefined when this mode is left */
    onUnfilteredMap: (map: RawMapData | undefined) => void;
}

export const GlassLineActions = ({
    engine,
    structures,
    toCm,
    linesState,
    loadCount,
    onRetryLines,
    onSaved,
    onUnfilteredMap,
    ...rest
}: GlassLineActionsProps): React.ReactElement => {
    const {data: unfilteredMap, status: mapState, refetch: refetchMap} = useUnfilteredMapQuery();
    const {mutate: save, isPending: saving} = useGlassLinesMutation();

    const linesKey = JSON.stringify(glassLinesPayload(structures, toCm));
    const lines = React.useMemo(() => JSON.parse(linesKey) as GlassLine[], [linesKey]);
    const result = React.useMemo(() => {
        return unfilteredMap !== undefined && lines.length > 0 ? computeGlassFilter(unfilteredMap, lines) : undefined;
    }, [unfilteredMap, lines]);

    const onUnfilteredMapRef = React.useRef(onUnfilteredMap);
    const shown = React.useRef({key: linesKey, loadCount: loadCount});
    React.useEffect(() => {
        onUnfilteredMapRef.current = onUnfilteredMap;
    });

    React.useEffect(() => {
        onUnfilteredMapRef.current(unfilteredMap);
    }, [unfilteredMap]);
    React.useEffect(() => {
        return () => {
            onUnfilteredMapRef.current(undefined);
        };
    }, []);

    React.useEffect(() => {
        // Only a change by the user plays the preview; loaded lines and map refreshes show the end state right away
        const changedByUser = shown.current.key !== linesKey && shown.current.loadCount === loadCount;
        shown.current = {key: linesKey, loadCount: loadCount};

        if (engine === null || result === undefined) {
            return;
        }

        const animate = changedByUser && !prefersReducedMotion();

        const overlay = new GlassPreviewOverlay(result, animate);
        engine.setOverlay(overlay);
        overlay.start(() => {
            engine.redraw();
        });

        return () => {
            overlay.stop();
            engine.setOverlay(undefined);
        };
    }, [engine, result, linesKey, loadCount]);

    if (linesState === "error" || mapState === "error") {
        return (
            <div className={styles.actions}>
                <p className={styles.hint}>{linesState === "error" ? "Could not load the saved lines" : "Could not load the map"}</p>
                <div className={styles.buttons}>
                    <CapsuleButton
                        onClick={() => {
                            if (linesState === "error") {
                                onRetryLines();
                            } else {
                                void refetchMap();
                            }
                        }}
                    >
                        Retry
                    </CapsuleButton>
                </div>
            </div>
        );
    }

    return (
        <StructureActions
            {...rest}
            docked={true}
            noun="mirror and window lines"
            count={structures.length}
            propertiesState={linesState}
            onRetryProperties={onRetryLines}
            addButtons={[{kind: "glassLine", label: "Add line"}]}
            saving={saving}
            onSave={() => {
                const key = linesKey;

                save(lines, {
                    onSuccess: () => {
                        onSaved(key);
                    },
                });
            }}
            status={<p className={styles.hint} role="status">{glassStatusText(lines.length, result)}</p>}
        />
    );
};
