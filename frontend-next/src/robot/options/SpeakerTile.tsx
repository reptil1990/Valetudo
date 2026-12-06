import { useSpeakerTestTriggerTriggerMutation, useSpeakerVolumeMutation, useSpeakerVolumeStateQuery } from "@api/hooks";
import React from "react";
import { CapsuleButton, Slider } from "../../components";
import { OptionGroup } from "./OptionGroup";
import styles from "./options.module.css";

export const SpeakerTile = (): React.ReactElement => {
    const {data: speakerVolume, isFetching: speakerVolumeLoading, isError: speakerVolumeError} = useSpeakerVolumeStateQuery();
    const {mutate: changeSpeakerVolume, isPending: speakerVolumeChanging} = useSpeakerVolumeMutation();
    const {mutate: testSpeaker, isPending: speakerTesting} = useSpeakerTestTriggerTriggerMutation();

    const loading = speakerVolumeChanging || speakerVolumeLoading || !speakerVolume;

    return (
        <OptionGroup title="Speaker" busy={loading && !speakerVolumeError}>
            {speakerVolumeError ? (
                <p className={styles.error}>Error loading speaker state.</p>
            ) : (
                <>
                    <Slider
                        label="Volume"
                        min={0}
                        max={100}
                        value={speakerVolume?.volume || 0}
                        disabled={speakerVolumeLoading || !speakerVolume}
                        onChange={() => undefined}
                        onCommit={volume => changeSpeakerVolume(volume)}
                    />
                    <div className={styles.actions}>
                        <CapsuleButton loading={speakerTesting} onClick={() => testSpeaker()}>Test sound volume</CapsuleButton>
                    </div>
                </>
            )}
        </OptionGroup>
    );
};
