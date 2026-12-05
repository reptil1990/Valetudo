import {
    useJoinSegmentsMutation,
    useMapSegmentMaterialControlPropertiesQuery,
    useRenameSegmentMutation,
    useSetSegmentMaterialMutation,
    useSplitSegmentMutation,
} from "@api/hooks";
import { MapSegmentMaterial } from "@api/types";
import CuttingLineClientStructure from "@classic/map/structures/client_structures/CuttingLineClientStructure";
import React from "react";
import { CapsuleButton, Sheet } from "../../components";
import type { Converter } from "./editStructures";
import styles from "./EditActions.module.css";

export interface SegmentInfo {
    name: string;
    material: MapSegmentMaterial;
}

export interface SegmentEditActionsProps {
    docked: boolean;
    segments: Record<string, SegmentInfo>;
    selectedIds: string[];
    cuttingLine: CuttingLineClientStructure | undefined;
    canEditSegments: boolean;
    canRename: boolean;
    canSetMaterial: boolean;
    toCm: Converter;
    onAddCuttingLine: () => void;
    onClear: () => void;
}

const MATERIAL_LABELS: Record<MapSegmentMaterial, string> = {
    [MapSegmentMaterial.Generic]: "Generic",
    [MapSegmentMaterial.Tile]: "Tile",
    [MapSegmentMaterial.Wood]: "Wood",
    [MapSegmentMaterial.WoodHorizontal]: "Wood (Horizontal)",
    [MapSegmentMaterial.WoodVertical]: "Wood (Vertical)",
    [MapSegmentMaterial.Carpet]: "Carpet",
    [MapSegmentMaterial.CarpetLow]: "Carpet (Low)",
    [MapSegmentMaterial.CarpetHigh]: "Carpet (High)",
};

interface RenameSheetProps {
    open: boolean;
    currentName: string;
    onClose: () => void;
    onRename: (name: string) => void;
}

const RenameSheet = ({open, currentName, onClose, onRename}: RenameSheetProps): React.ReactElement => {
    const [name, setName] = React.useState(currentName);
    const trimmed = name.trim();

    React.useEffect(() => {
        if (open) {
            setName(currentName);
        }
    }, [open, currentName]);

    const submit = (): void => {
        if (trimmed !== "") {
            onRename(trimmed);
        }
    };

    return (
        <Sheet open={open} onClose={onClose} title="Rename room">
            <form
                onSubmit={event => {
                    event.preventDefault();
                    submit();
                }}
            >
                <label className={styles.field}>
                    Room name
                    <input
                        className={styles.input}
                        value={name}
                        autoComplete="off"
                        onChange={event => {
                            setName(event.target.value);
                        }}
                    />
                </label>
                <div className={styles.sheetButtons}>
                    <CapsuleButton onClick={onClose}>Cancel</CapsuleButton>
                    <CapsuleButton type="submit" variant="primary" disabled={trimmed === ""} onClick={() => undefined}>
                        Rename
                    </CapsuleButton>
                </div>
            </form>
        </Sheet>
    );
};

interface MaterialSheetProps {
    open: boolean;
    name: string;
    currentMaterial: MapSegmentMaterial;
    onClose: () => void;
    onSubmit: (material: MapSegmentMaterial) => void;
}

const MaterialSheet = ({open, name, currentMaterial, onClose, onSubmit}: MaterialSheetProps): React.ReactElement => {
    const [material, setMaterial] = React.useState(currentMaterial);
    const {data: properties, isPending} = useMapSegmentMaterialControlPropertiesQuery();

    React.useEffect(() => {
        if (open) {
            setMaterial(currentMaterial);
        }
    }, [open, currentMaterial]);

    return (
        <Sheet open={open} onClose={onClose} title="Floor material">
            <p className={styles.sheetText}>What is the floor of &apos;{name}&apos; made of?</p>
            {isPending ? (
                <p className={styles.sheetText}>Loading…</p>
            ) : (
                <fieldset className={styles.options}>
                    <legend className={styles.visuallyHidden}>Material</legend>
                    {(properties?.supportedMaterials ?? []).map(option => (
                        <label key={option} className={styles.option}>
                            <input
                                type="radio"
                                name="material"
                                value={option}
                                checked={material === option}
                                onChange={() => {
                                    setMaterial(option);
                                }}
                            />
                            {MATERIAL_LABELS[option] ?? option}
                        </label>
                    ))}
                </fieldset>
            )}
            <div className={styles.sheetButtons}>
                <CapsuleButton onClick={onClose}>Cancel</CapsuleButton>
                <CapsuleButton
                    variant="primary"
                    onClick={() => {
                        onSubmit(material);
                    }}
                >
                    Save
                </CapsuleButton>
            </div>
        </Sheet>
    );
};

// Mirrors the classic SegmentActions; editing is only possible while the robot is docked
export const SegmentEditActions = ({
    docked,
    segments,
    selectedIds,
    cuttingLine,
    canEditSegments,
    canRename,
    canSetMaterial,
    toCm,
    onAddCuttingLine,
    onClear,
}: SegmentEditActionsProps): React.ReactElement => {
    const [renameOpen, setRenameOpen] = React.useState(false);
    const [materialOpen, setMaterialOpen] = React.useState(false);

    const {mutate: joinSegments, isPending: joining} = useJoinSegmentsMutation({onSuccess: onClear});
    const {mutate: splitSegment, isPending: splitting} = useSplitSegmentMutation({onSuccess: onClear});
    const {mutate: renameSegment, isPending: renaming} = useRenameSegmentMutation({onSuccess: onClear});
    const {mutate: setSegmentMaterial, isPending: settingMaterial} = useSetSegmentMaterialMutation({onSuccess: onClear});

    const nameOf = (id: string): string => segments[id]?.name ?? id;
    const single = selectedIds.length === 1 ? selectedIds[0] : undefined;

    if (!docked) {
        return (
            <div className={styles.actions}>
                <p className={styles.hint}>Editing rooms requires the robot to be docked</p>
            </div>
        );
    }

    let hint: string;
    if (cuttingLine !== undefined && single !== undefined) {
        hint = `Drag the line across ${nameOf(single)}, then split`;
    } else if (selectedIds.length === 0) {
        hint = "Select a room to start editing";
    } else {
        hint = selectedIds.map(nameOf).join(" and ");
    }

    return (
        <div className={styles.actions}>
            <p className={styles.hint}>{hint}</p>
            {(selectedIds.length > 0 || cuttingLine !== undefined) && (
                <div className={styles.buttons}>
                    {canEditSegments && cuttingLine === undefined && (
                        <CapsuleButton
                            loading={joining}
                            disabled={selectedIds.length !== 2}
                            onClick={() => {
                                joinSegments({segment_a_id: selectedIds[0], segment_b_id: selectedIds[1]});
                            }}
                        >
                            Join
                        </CapsuleButton>
                    )}
                    {canRename && single !== undefined && cuttingLine === undefined && (
                        <CapsuleButton
                            loading={renaming}
                            onClick={() => {
                                setRenameOpen(true);
                            }}
                        >
                            Rename
                        </CapsuleButton>
                    )}
                    {canSetMaterial && single !== undefined && cuttingLine === undefined && (
                        <CapsuleButton
                            loading={settingMaterial}
                            onClick={() => {
                                setMaterialOpen(true);
                            }}
                        >
                            Material
                        </CapsuleButton>
                    )}
                    {canEditSegments && single !== undefined && cuttingLine === undefined && (
                        <CapsuleButton disabled={joining} onClick={onAddCuttingLine}>Split</CapsuleButton>
                    )}
                    {canEditSegments && single !== undefined && cuttingLine !== undefined && (
                        <CapsuleButton
                            variant="primary"
                            loading={splitting}
                            onClick={() => {
                                splitSegment({
                                    segment_id: single,
                                    pA: toCm({x: cuttingLine.x0, y: cuttingLine.y0}),
                                    pB: toCm({x: cuttingLine.x1, y: cuttingLine.y1}),
                                });
                            }}
                        >
                            Split
                        </CapsuleButton>
                    )}
                    <CapsuleButton onClick={onClear}>Clear</CapsuleButton>
                </div>
            )}

            {canRename && single !== undefined && (
                <RenameSheet
                    open={renameOpen}
                    currentName={nameOf(single)}
                    onClose={() => {
                        setRenameOpen(false);
                    }}
                    onRename={name => {
                        setRenameOpen(false);
                        renameSegment({segment_id: single, name: name});
                    }}
                />
            )}
            {canSetMaterial && single !== undefined && (
                <MaterialSheet
                    open={materialOpen}
                    name={nameOf(single)}
                    currentMaterial={segments[single]?.material ?? MapSegmentMaterial.Generic}
                    onClose={() => {
                        setMaterialOpen(false);
                    }}
                    onSubmit={material => {
                        setMaterialOpen(false);
                        setSegmentMaterial({segment_id: single, material: material});
                    }}
                />
            )}
        </div>
    );
};
