import { Capability } from "@api/types";
import React from "react";
import { PageHeader, useMasonryGrid } from "../../components";
import { useCapabilitiesSupported } from "../../shell/CapabilitiesProvider";
import { DoNotDisturbTile } from "./DoNotDisturbTile";
import styles from "./options.module.css";
import { SpeakerTile } from "./SpeakerTile";
import { VoicePackTile } from "./VoicePackTile";

const SystemOptions = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const [speakerVolumeControl, speakerTest, voicePackManagement, doNotDisturb] = useCapabilitiesSupported(
        Capability.SpeakerVolumeControl,
        Capability.SpeakerTest,
        Capability.VoicePackManagement,
        Capability.DoNotDisturb
    );

    return (
        <div className={styles.page}>
            <PageHeader title="System options" back/>
            <div ref={gridRef} className={styles.grid}>
                {/* Volume and test sound only make sense together */}
                {speakerVolumeControl && speakerTest && <SpeakerTile/>}
                {voicePackManagement && <VoicePackTile/>}
                {doNotDisturb && <DoNotDisturbTile/>}
            </div>
        </div>
    );
};

export default SystemOptions;
