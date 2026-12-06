import { useDuststreamingConfigurationQuery } from "@api/hooks";
import { Capability } from "@api/types";
import { MapManagementHelp } from "@classic/options/res/MapManagementHelp";
import { MapUtilitiesHelp } from "@classic/options/res/MapUtilitiesHelp";
import React from "react";
import { PageHeader, useMasonryGrid } from "../components";
import { OptionGroup } from "../robot/options/OptionGroup";
import { LinkRow } from "../robot/options/rows";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import { HelpButton } from "./HelpButton";
import { MapExportRow, MappingPassRow, MapResetRow, PendingMapChangeTile, PersistentMapRow } from "./MapOptionRows";
import styles from "./MapOptions.module.css";

const always = (): boolean => true;

const joinList = (parts: string[]): string => {
    return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
};

// Gating mirrors the classic frontend/src/options/MapManagement.tsx
const MapOptionsPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const [
        persistentMapControl,
        mappingPass,
        mapReset,
        segmentEdit,
        segmentRename,
        virtualRestrictions,
        mapAnnotations,
        duststreaming,
    ] = useCapabilitiesSupported(
        Capability.PersistentMapControl,
        Capability.MappingPass,
        Capability.MapReset,
        Capability.MapSegmentEdit,
        Capability.MapSegmentRename,
        Capability.CombinedVirtualRestrictions,
        Capability.MapAnnotations,
        Capability.Duststreaming
    );

    const {data: duststreamingConfiguration} = useDuststreamingConfigurationQuery({enabled: duststreaming});
    const spectator = duststreaming && duststreamingConfiguration?.enabled === true;

    // The classic page had one link per editor mode; this UI has one editor with all of them
    const editParts: string[] = [];
    if (segmentEdit || segmentRename) {
        editParts.push("segments");
    }
    if (virtualRestrictions) {
        editParts.push("virtual restrictions");
    }
    if (mapAnnotations) {
        editParts.push("annotations");
    }

    const robotManaged = persistentMapControl || mappingPass || mapReset;
    const showRobotManaged = robotManaged || editParts.length > 0;

    return (
        <div className={styles.page}>
            <PageHeader title="Map options" back/>
            <div ref={gridRef} className={styles.grid}>
                <PendingMapChangeTile/>
                {showRobotManaged && (
                    <OptionGroup title="Robot-managed Map Features" actions={<HelpButton text={MapManagementHelp}/>}>
                        <p className={styles.muted}>These features are managed and provided by the robot&apos;s firmware</p>
                        {robotManaged && (
                            <div className={styles.section}>
                                {persistentMapControl && <PersistentMapRow/>}
                                {mappingPass && <MappingPassRow/>}
                                {mapReset && <MapResetRow/>}
                            </div>
                        )}
                        {editParts.length > 0 && (
                            <div className={styles.section}>
                                <LinkRow
                                    spec={{label: "Edit map", description: `Modify the map's ${joinList(editParts)}`, to: "/map/edit"}}
                                    supported={always}
                                />
                            </div>
                        )}
                    </OptionGroup>
                )}
                <OptionGroup title="Map Utilities" actions={<HelpButton text={MapUtilitiesHelp}/>}>
                    <p className={styles.muted}>Do neat things with the map</p>
                    <div className={styles.section}>
                        <LinkRow
                            spec={{label: "Robot Coverage Map", description: "Check the robots coverage", to: "/options/map/coverage"}}
                            supported={always}
                        />
                        {spectator && (
                            <LinkRow
                                spec={{label: "Spectator Map", description: "Watch it clean", to: "/options/map/spectator"}}
                                supported={always}
                            />
                        )}
                        <MapExportRow/>
                    </div>
                </OptionGroup>
            </div>
        </div>
    );
};

export default MapOptionsPage;
