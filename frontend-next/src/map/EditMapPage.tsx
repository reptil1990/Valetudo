import { useGlassLinesQuery, useRobotMapQuery, useRobotStatusQuery } from "@api/hooks";
import { RawMapData, RawMapEntityType, RawMapLayerType } from "@api/RawMapData";
import { Capability, MapSegmentMaterial } from "@api/types";
import CuttingLineClientStructure from "@classic/map/structures/client_structures/CuttingLineClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import { useSnackbar } from "notistack";
import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Tile } from "../components";
import { useCapabilitiesStatus, useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import { useNavigationGuard } from "../shell/NavigationGuard";
import { AnnotationActions } from "./edit/AnnotationActions";
import { EDIT_MODE_LABELS, EditModeSwitcher } from "./edit/EditModeSwitcher";
import {
    createStructure,
    EditMode,
    glassLineStructures,
    isStructureOf,
    payloadKey,
    StructureKind,
    StructureMode,
    structuresFromMap,
} from "./edit/editStructures";
import { GlassLineActions } from "./edit/GlassLineActions";
import { HelpSheet } from "./edit/HelpSheet";
import { RestrictionActions } from "./edit/RestrictionActions";
import { SegmentEditActions, SegmentInfo } from "./edit/SegmentEditActions";
import { UnsavedChangesSheet } from "./edit/UnsavedChangesSheet";
import type { MapContent, MapEngine } from "./engine/MapEngine";
import InteractiveMap from "./InteractiveMap";
import styles from "./EditMapPage.module.css";

// The classic editor only shows the dock and carpets; restrictions and annotations become editable structures instead
const classicEntities = (entity: { type: RawMapEntityType }): boolean => {
    return entity.type === RawMapEntityType.ChargerLocation || entity.type === RawMapEntityType.Carpet;
};

const MODE_CONTENT: Record<EditMode, MapContent> = {
    rooms: {entityFilter: classicEntities, pathOpacity: 0},
    restrictions: {entityFilter: classicEntities, segmentLabels: false, pathOpacity: 0.5},
    annotations: {entityFilter: classicEntities, pathOpacity: 0},
    // The dock is where the preview's flood starts
    glass: {entityFilter: classicEntities, segmentLabels: false, pathOpacity: 0},
};

const segmentInfo = (rawMap: RawMapData): Record<string, SegmentInfo> => {
    const segments: Record<string, SegmentInfo> = {};

    rawMap.layers.forEach(layer => {
        const id = layer.metaData.segmentId;

        if (layer.type === RawMapLayerType.Segment && id !== undefined) {
            segments[id] = {
                name: layer.metaData.name ?? id,
                material: (layer.metaData.material ?? MapSegmentMaterial.Generic) as unknown as MapSegmentMaterial,
            };
        }
    });

    return segments;
};

const BackGlyph = (): React.ReactElement => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7"/>
    </svg>
);

const HelpGlyph = (): React.ReactElement => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"/>
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.3 2.37c-.5.18-.8.64-.8 1.16V14"/>
        <circle cx="12" cy="17" r="0.6" fill="currentColor"/>
    </svg>
);

interface Baseline {
    mode: EditMode;
    key: string;
}

interface EditorProps {
    rawMap: RawMapData;
    docked: boolean;
    modes: EditMode[];
    canEditSegments: boolean;
    canRename: boolean;
    canSetMaterial: boolean;
}

const Editor = ({rawMap, docked, modes, canEditSegments, canRename, canSetMaterial}: EditorProps): React.ReactElement => {
    const navigate = useNavigate();
    const location = useLocation();
    const {enqueueSnackbar} = useSnackbar();

    const [engine, setEngine] = React.useState<MapEngine | null>(null);
    const [mode, setMode] = React.useState<EditMode>(modes[0]);
    const [revision, bumpRevision] = React.useReducer((n: number) => n + 1, 0);
    const [selected, setSelected] = React.useState<string[]>([]);
    const [baseline, setBaseline] = React.useState<Baseline>({mode: "rooms", key: ""});
    const [pendingAction, setPendingAction] = React.useState<(() => void) | null>(null);
    const [helpOpen, setHelpOpen] = React.useState(false);
    const [unfilteredMap, setUnfilteredMap] = React.useState<RawMapData | undefined>(undefined);
    const [loadCount, bumpLoadCount] = React.useReducer((n: number) => n + 1, 0);
    const {data: glassLines, status: glassLinesState, refetch: refetchGlassLines} = useGlassLinesQuery();
    const savedGlassLines = mode === "glass" ? glassLines : undefined;

    const rawMapRef = React.useRef(rawMap);
    const reloadOnMapUpdate = React.useRef(false);

    const toCm = React.useCallback((p: PointCoordinates) => engine!.convertPixelCoordinatesToCMSpace(p), [engine]);

    // Recomputed on every engine change; the structures live in the engine, not in React state
    const structures = React.useMemo(() => engine?.getClientStructures() ?? [], [engine, revision]); // eslint-disable-line react-hooks/exhaustive-deps
    const structureMode: StructureMode | undefined = mode === "rooms" ? undefined : mode;
    const modeStructures = structureMode === undefined ? [] : structures.filter(s => isStructureOf(structureMode, s));
    const cuttingLine = structures.find(s => s.type === CuttingLineClientStructure.TYPE) as CuttingLineClientStructure | undefined;
    const dirty = engine !== null && structureMode !== undefined && baseline.mode === structureMode &&
        payloadKey(structureMode, modeStructures, toCm) !== baseline.key;

    const segments = React.useMemo(() => segmentInfo(rawMap), [rawMap]);
    const selectedIds = React.useMemo(() => selected.filter(id => segments[id] !== undefined), [selected, segments]);

    React.useEffect(() => {
        rawMapRef.current = rawMap;
    });

    React.useEffect(() => {
        return engine?.on("change", bumpRevision);
    }, [engine]);

    // Like the classic editor, the structures are loaded from the map once and then only on Refresh or after saving
    const loadStructures = React.useCallback((map: RawMapData) => {
        if (engine === null) {
            return;
        }

        engine.clearClientStructures();
        bumpLoadCount();
        if (mode === "rooms" || (mode === "glass" && savedGlassLines === undefined)) {
            return;
        }

        const toPixel = (p: PointCoordinates): PointCoordinates => engine.convertCMCoordinatesToPixelSpace(p);
        const loaded = mode === "glass" ? glassLineStructures(savedGlassLines!, toPixel) : structuresFromMap(mode, map, toPixel);
        loaded.forEach(s => {
            engine.addClientStructure(s);
        });
        setBaseline({mode: mode, key: payloadKey(mode, engine.getClientStructures(), p => engine.convertPixelCoordinatesToCMSpace(p))});
    }, [engine, mode, savedGlassLines]);

    React.useEffect(() => {
        reloadOnMapUpdate.current = false;
        setSelected([]);
        loadStructures(rawMapRef.current);
    }, [loadStructures]);

    React.useEffect(() => {
        if (reloadOnMapUpdate.current) {
            reloadOnMapUpdate.current = false;
            loadStructures(rawMap);
        }
    }, [rawMap, loadStructures]);

    React.useEffect(() => {
        engine?.setMapContent(MODE_CONTENT[mode]);
    }, [engine, mode]);

    // The glass lines only change what Valetudo shows, so the robot need not be docked for them
    React.useEffect(() => {
        engine?.setInteractionMode(docked || mode === "glass" ? "structures" : "view");
    }, [engine, docked, mode]);

    React.useEffect(() => {
        engine?.setSelectedSegments(selectedIds, false);
    }, [engine, selectedIds]);

    const onTapSegment = React.useRef<(id: string) => void>(() => undefined);
    React.useEffect(() => {
        onTapSegment.current = (id: string) => {
            if (mode !== "rooms" || !docked || cuttingLine !== undefined) {
                return;
            }

            // At most two rooms, which is all that join needs
            setSelected(previous => {
                if (previous.includes(id)) {
                    return previous.filter(s => s !== id);
                }

                return previous.length < 2 ? [...previous, id] : previous;
            });
        };
    });
    React.useEffect(() => {
        return engine?.on("tap-segment", id => {
            onTapSegment.current(id);
        });
    }, [engine]);

    React.useEffect(() => {
        if (!dirty) {
            return;
        }

        const onBeforeUnload = (event: BeforeUnloadEvent): void => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", onBeforeUnload);

        return () => {
            window.removeEventListener("beforeunload", onBeforeUnload);
        };
    }, [dirty]);

    const confirmNavigation = useNavigationGuard(() => dirty);

    const guard = (action: () => void): void => {
        if (dirty) {
            setPendingAction(() => action);
        } else {
            action();
        }
    };

    const addStructure = (kind: StructureKind): void => {
        engine?.addClientStructure(createStructure(kind, engine.getViewportCenter()));
    };

    const clearRooms = (): void => {
        setSelected([]);
        if (cuttingLine !== undefined) {
            engine?.removeClientStructure(cuttingLine);
        }
    };

    const structureProps = {
        docked: docked,
        dirty: dirty,
        structures: modeStructures,
        toCm: toCm,
        onAdd: addStructure,
        onClear: () => {
            modeStructures.forEach(s => {
                engine?.removeClientStructure(s);
            });
        },
        onRefresh: () => {
            loadStructures(rawMapRef.current);
        },
        onSaved: (key: string) => {
            setBaseline({mode: mode, key: key});
            reloadOnMapUpdate.current = true;
            enqueueSnackbar("Saved successfully", {variant: "success"});
        },
    };

    return (
        <div className={styles.page}>
            <InteractiveMap
                rawMap={mode === "glass" && unfilteredMap !== undefined ? unfilteredMap : rawMap}
                onReady={setEngine}
                className={styles.map}
            />

            <div className={styles.topBar}>
                <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Back"
                    onClick={() => {
                        confirmNavigation(() => {
                            if (location.key === "default") {
                                navigate("/");
                            } else {
                                navigate(-1);
                            }
                        });
                    }}
                >
                    <BackGlyph/>
                </button>
                <h1 className={styles.title}>{modes.length > 1 ? "Edit map" : EDIT_MODE_LABELS[mode]}</h1>
                <button
                    type="button"
                    className={styles.iconButton}
                    aria-label="Help"
                    onClick={() => {
                        setHelpOpen(true);
                    }}
                >
                    <HelpGlyph/>
                </button>
                {modes.length > 1 && (
                    <EditModeSwitcher
                        className={styles.switcher}
                        modes={modes}
                        value={mode}
                        onChange={next => {
                            guard(() => {
                                setMode(next);
                            });
                        }}
                    />
                )}
            </div>

            <div role="toolbar" aria-label="Edit actions" className={styles.actionBar}>
                {mode === "rooms" && (
                    <SegmentEditActions
                        docked={docked}
                        segments={segments}
                        selectedIds={selectedIds}
                        cuttingLine={cuttingLine}
                        canEditSegments={canEditSegments}
                        canRename={canRename}
                        canSetMaterial={canSetMaterial}
                        toCm={toCm}
                        onAddCuttingLine={() => {
                            addStructure("cuttingLine");
                        }}
                        onClear={clearRooms}
                    />
                )}
                {mode === "restrictions" && <RestrictionActions {...structureProps}/>}
                {mode === "annotations" && <AnnotationActions {...structureProps}/>}
                {mode === "glass" && (
                    <GlassLineActions
                        {...structureProps}
                        engine={engine}
                        linesState={glassLinesState}
                        loadCount={loadCount}
                        onRetryLines={() => {
                            void refetchGlassLines();
                        }}
                        onUnfilteredMap={setUnfilteredMap}
                    />
                )}
            </div>

            <UnsavedChangesSheet
                open={pendingAction !== null}
                onStay={() => {
                    setPendingAction(null);
                }}
                onDiscard={() => {
                    const action = pendingAction;
                    setPendingAction(null);
                    action?.();
                }}
            />
            <HelpSheet
                mode={mode}
                open={helpOpen}
                onClose={() => {
                    setHelpOpen(false);
                }}
            />
        </div>
    );
};

const EditMapPage = (): React.ReactElement => {
    const {data: rawMap, isPending: mapPending, isError: mapError, refetch: refetchMap} = useRobotMapQuery();
    const {data: status, isPending: statusPending} = useRobotStatusQuery();
    const {status: capabilitiesState} = useCapabilitiesStatus();
    const [
        segmentEditSupported,
        segmentRenameSupported,
        segmentMaterialSupported,
        restrictionsSupported,
        annotationsSupported,
    ] = useCapabilitiesSupported(
        Capability.MapSegmentEdit,
        Capability.MapSegmentRename,
        Capability.MapSegmentMaterialControl,
        Capability.CombinedVirtualRestrictions,
        Capability.MapAnnotations
    );

    const modes: EditMode[] = [];
    if (segmentEditSupported || segmentRenameSupported) {
        modes.push("rooms");
    }
    if (restrictionsSupported) {
        modes.push("restrictions");
    }
    if (annotationsSupported) {
        modes.push("annotations");
    }
    // Needs no capability: the lines only filter the map that Valetudo shows
    modes.push("glass");

    let content: React.ReactNode;
    if (mapError) {
        content = (
            <Tile
                title="Map"
                state="error"
                className={styles.statusTile}
                onRetry={() => {
                    void refetchMap();
                }}
            />
        );
    } else if ((rawMap === undefined && mapPending) || (status === undefined && statusPending) || capabilitiesState === "pending") {
        content = <Tile title="Map" state="loading" className={styles.statusTile}/>;
    } else if (!rawMap) {
        content = <Tile title="Map" className={styles.statusTile}>No map data</Tile>;
    } else {
        // Keyed so that a robot with different capabilities starts over in its first mode
        return (
            <Editor
                key={modes.join()}
                rawMap={rawMap}
                docked={status?.value === "docked"}
                modes={modes}
                canEditSegments={segmentEditSupported}
                canRename={segmentRenameSupported}
                canSetMaterial={segmentMaterialSupported}
            />
        );
    }

    return <div className={styles.statusPage}>{content}</div>;
};

export default EditMapPage;
