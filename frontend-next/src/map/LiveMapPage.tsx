import { useMapSegmentationPropertiesQuery, useRobotMapQuery } from "@api/hooks";
import { RawMapLayerType } from "@api/RawMapData";
import { Capability } from "@api/types";
import GoToTargetClientStructure from "@classic/map/structures/client_structures/GoToTargetClientStructure";
import ZoneClientStructure from "@classic/map/structures/client_structures/ZoneClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import React from "react";
import { CapsuleButton, Skeleton } from "../components";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import type { MapEngine } from "./engine/MapEngine";
import ObstacleMapStructure from "./engine/ObstacleMapStructure";
import InteractiveMap from "./InteractiveMap";
import GoToActions from "./live/GoToActions";
import MapToolbar from "./live/MapToolbar";
import ModeSwitcher, { LiveMapMode } from "./live/ModeSwitcher";
import SegmentActions from "./live/SegmentActions";
import ZoneActions from "./live/ZoneActions";
import { ObstacleDetails, ObstacleSheet } from "./ObstacleSheet";
import styles from "./LiveMapPage.module.css";

const MODE_STORAGE_KEY = "live-map-mode";

const readStoredMode = (): string | null => {
    try {
        return window.localStorage.getItem(MODE_STORAGE_KEY);
    } catch (e) {
        return null;
    }
};

const LiveMapPage = (): React.ReactElement => {
    const {data: rawMap, isError: mapError, refetch: refetchMap} = useRobotMapQuery();
    const [segmentation, zoneCleaning, goToLocation] = useCapabilitiesSupported(
        Capability.MapSegmentation,
        Capability.ZoneCleaning,
        Capability.GoToLocation
    );
    const {data: segmentationProperties} = useMapSegmentationPropertiesQuery(segmentation);
    const showOrder = segmentationProperties?.customOrderSupport ?? false;

    const modes = React.useMemo(() => {
        const supported: LiveMapMode[] = [];
        if (segmentation) {
            supported.push("segments");
        }
        if (zoneCleaning) {
            supported.push("zones");
        }
        if (goToLocation) {
            supported.push("goto");
        }

        return supported;
    }, [segmentation, zoneCleaning, goToLocation]);

    const [preferredMode, setPreferredMode] = React.useState(readStoredMode);
    const mode: LiveMapMode | undefined = modes.find(m => {
        return m === preferredMode;
    }) ?? modes[0];

    const [engine, setEngine] = React.useState<MapEngine | null>(null);
    const [selectedSegments, setSelectedSegments] = React.useState<string[]>([]);
    const [zones, setZones] = React.useState<ZoneClientStructure[]>([]);
    const [goToTarget, setGoToTarget] = React.useState<GoToTargetClientStructure | undefined>(undefined);
    const [obstacle, setObstacle] = React.useState<ObstacleDetails | null>(null);

    const applySelection = React.useCallback((ids: string[]) => {
        engine?.setSelectedSegments(ids, showOrder);
        setSelectedSegments(ids);
    }, [engine, showOrder]);

    const removeStructures = React.useCallback((type: string) => {
        engine?.getClientStructures().filter(s => {
            return s.type === type;
        }).forEach(s => {
            engine.removeClientStructure(s);
        });
    }, [engine]);

    React.useEffect(() => {
        if (engine === null) {
            return;
        }

        engine.setSelectedSegments(engine.getSelectedSegments(), showOrder);
    }, [engine, showOrder]);

    React.useEffect(() => {
        if (engine === null) {
            return;
        }

        const sync = (): void => {
            const structures = engine.getClientStructures();

            setZones(structures.filter(s => {
                return s.type === ZoneClientStructure.TYPE;
            }) as ZoneClientStructure[]);
            setGoToTarget(structures.find(s => {
                return s.type === GoToTargetClientStructure.TYPE;
            }) as GoToTargetClientStructure | undefined);
        };

        sync();

        return engine.on("change", sync);
    }, [engine]);

    React.useEffect(() => {
        return engine?.on("tap-structure", structure => {
            if (structure instanceof ObstacleMapStructure) {
                setObstacle({label: structure.label, id: structure.id});
            }
        });
    }, [engine]);

    React.useEffect(() => {
        if (engine === null) {
            return;
        }

        // Zones are dragged and resized; everywhere else a drag pans the map
        engine.setInteractionMode(mode === "zones" ? "structures" : "view");

        if (mode === "segments") {
            return engine.on("tap-segment", id => {
                const selected = engine.getSelectedSegments();

                applySelection(selected.includes(id) ? selected.filter(s => {
                    return s !== id;
                }) : [...selected, id]);
            });
        }

        if (mode === "goto") {
            return engine.on("tap-map", point => {
                removeStructures(GoToTargetClientStructure.TYPE);
                engine.addClientStructure(new GoToTargetClientStructure(point.x, point.y));
            });
        }
    }, [engine, mode, applySelection, removeStructures]);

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
        const selected = engine.getSelectedSegments();
        const kept = selected.filter(id => {
            return existing.includes(id);
        });

        if (kept.length !== selected.length) {
            applySelection(kept);
        }
    }, [engine, rawMap, applySelection]);

    const changeMode = (next: LiveMapMode): void => {
        applySelection([]);
        engine?.clearClientStructures();
        setPreferredMode(next);

        try {
            window.localStorage.setItem(MODE_STORAGE_KEY, next);
        } catch (e) {
            /* without storage the mode is not remembered */
        }
    };

    const convertPixelCoordinatesToCMSpace = React.useCallback((point: PointCoordinates): PointCoordinates => {
        return engine!.convertPixelCoordinatesToCMSpace(point);
    }, [engine]);

    let map: React.ReactNode;
    if (rawMap !== undefined) {
        map = <InteractiveMap rawMap={rawMap} onReady={setEngine} className={styles.map}/>;
    } else if (mapError) {
        map = (
            <div className={styles.message}>
                <p>Couldn&apos;t load the map</p>
                <CapsuleButton icon="retry" onClick={() => {
                    void refetchMap();
                }}>
                    Retry
                </CapsuleButton>
            </div>
        );
    } else {
        map = <Skeleton height="100%" className={styles.loading}/>;
    }

    let actions: React.ReactNode = null;
    if (engine !== null && rawMap !== undefined) {
        switch (mode) {
            case "segments":
                actions = (
                    <SegmentActions
                        segments={selectedSegments}
                        onClear={() => {
                            applySelection([]);
                        }}
                    />
                );
                break;
            case "zones":
                actions = (
                    <ZoneActions
                        zones={zones}
                        convertPixelCoordinatesToCMSpace={convertPixelCoordinatesToCMSpace}
                        onClear={() => {
                            removeStructures(ZoneClientStructure.TYPE);
                        }}
                        onAdd={() => {
                            const center = engine.getViewportCenter();

                            engine.addClientStructure(new ZoneClientStructure(
                                center.x - 15, center.y - 15,
                                center.x + 15, center.y + 15,
                                true
                            ));
                        }}
                    />
                );
                break;
            case "goto":
                actions = (
                    <GoToActions
                        goToTarget={goToTarget}
                        convertPixelCoordinatesToCMSpace={convertPixelCoordinatesToCMSpace}
                        onClear={() => {
                            removeStructures(GoToTargetClientStructure.TYPE);
                        }}
                    />
                );
                break;
        }
    }

    return (
        <div className={styles.page}>
            <h1 className={styles.title}>Map</h1>
            {map}
            <div className={styles.top}>
                {rawMap !== undefined && mode !== undefined && (
                    <ModeSwitcher modes={modes} mode={mode} onChange={changeMode}/>
                )}
                <MapToolbar
                    onFit={() => {
                        engine?.fit();
                    }}
                />
            </div>
            {actions !== null && <div className={styles.bottom}>{actions}</div>}
            <ObstacleSheet
                obstacle={obstacle}
                onClose={() => {
                    setObstacle(null);
                }}
            />
        </div>
    );
};

export default LiveMapPage;
