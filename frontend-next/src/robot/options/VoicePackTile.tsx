import { useVoicePackManagementMutation, useVoicePackManagementStateQuery } from "@api/hooks";
import { VoicePackManagementCommand } from "@api/types";
import { VoicepackHelp } from "@classic/robot/capabilities/res/VoicepackHelp";
import React from "react";
import { CapsuleButton, TextField } from "../../components";
import { HelpButton } from "./HelpButton";
import { OptionGroup } from "./OptionGroup";
import styles from "./options.module.css";

export const VoicePackTile = (): React.ReactElement => {
    const {
        data: voicePack,
        isFetching: voicePackFetching,
        isError: voicePackError,
        refetch: voicePackRefetch,
    } = useVoicePackManagementStateQuery();
    const {mutate: sendVoicePackCommand, isPending: voicePackMutating} = useVoicePackManagementMutation();

    const [url, setUrl] = React.useState("");
    const [languageCode, setLanguageCode] = React.useState("");
    const [hash, setHash] = React.useState("");

    const statusType = voicePack?.operationStatus.type;
    const isDownloading = statusType === "downloading";
    const isInstalling = statusType === "installing";
    const isWorking = isDownloading || isInstalling;
    const commandDisabled = !voicePack || isWorking;
    const progressValue = voicePack?.operationStatus.progress;

    React.useEffect(() => {
        if (!isWorking) {
            return;
        }

        const interval = setInterval(() => {
            void voicePackRefetch();
        }, 1000);

        return () => clearInterval(interval);
    }, [isWorking, voicePackRefetch]);

    const loading = voicePackFetching || voicePackMutating || !voicePack;

    return (
        <OptionGroup title="Voice packs" busy={loading && !voicePackError} actions={<HelpButton text={VoicepackHelp}/>}>
            {voicePackError ? (
                <p className={styles.error}>Error loading voice pack management state.</p>
            ) : (
                <>
                    <p>Current language: {voicePack?.currentLanguage}</p>
                    {statusType === "error" && (
                        <p className={styles.error}>Error installing voice pack. Check the log for details.</p>
                    )}
                    {isWorking && (
                        <div className={styles.progress}>
                            <span className={styles.muted}>{isDownloading ? "Downloading..." : "Installing..."}</span>
                            <progress
                                className={styles.progressBar}
                                max={100}
                                value={progressValue || undefined}
                                aria-label={isDownloading ? "Download progress" : "Installation progress"}
                            />
                        </div>
                    )}
                    <div className={styles.fields}>
                        <TextField label="URL" value={url} onChange={setUrl} placeholder="https://" disabled={commandDisabled}/>
                        <TextField label="Language code" value={languageCode} onChange={setLanguageCode} placeholder="VA" disabled={commandDisabled}/>
                        <TextField label="Hash" value={hash} onChange={setHash} disabled={commandDisabled}/>
                    </div>
                    <div className={styles.actions}>
                        <CapsuleButton
                            loading={voicePackMutating || commandDisabled}
                            onClick={() => {
                                const command: VoicePackManagementCommand = {
                                    action: "download",
                                    url: url,
                                    hash: hash,
                                    language: languageCode,
                                };
                                sendVoicePackCommand(command);
                            }}
                        >
                            Set voice pack
                        </CapsuleButton>
                    </div>
                </>
            )}
        </OptionGroup>
    );
};
