import {
    useDuststreamingConfigurationMutation,
    useDuststreamingConfigurationQuery,
    useDuststreamingPropertiesQuery,
    useSystemRuntimeInfoQuery,
} from "@api/hooks";
import { DuststreamingInstallInstructions, DuststreamingLecture } from "@classic/components/list_menu/res/Duststreaming";
import React from "react";
import { CapsuleButton, ConfirmSheet, InfoBox, Markdown, SettingRow, Sheet } from "../../components";
import styles from "./Options.module.css";

const CONFIRMATION_COOLDOWN_SECONDS = 60;
const SKIP_COOLDOWN_CODE = "skip";

// Counts down only while the window has focus, so the lecture cannot be waited out in another tab
const useCooldown = (open: boolean): number => {
    const [secondsRemaining, setSecondsRemaining] = React.useState(CONFIRMATION_COOLDOWN_SECONDS);

    React.useEffect(() => {
        if (!open) {
            setSecondsRemaining(CONFIRMATION_COOLDOWN_SECONDS);

            return;
        }

        let timer: ReturnType<typeof setInterval> | null = null;

        const stop = (): void => {
            if (timer !== null) {
                clearInterval(timer);
                timer = null;
            }
        };

        const tick = (): void => {
            setSecondsRemaining(previous => {
                if (previous <= 1) {
                    stop();

                    return 0;
                }

                return previous - 1;
            });
        };

        const start = (): void => {
            if (timer === null) {
                timer = setInterval(tick, 1000);
            }
        };

        if (document.hasFocus()) {
            start();
        }

        window.addEventListener("focus", start);
        window.addEventListener("blur", stop);

        return () => {
            window.removeEventListener("focus", start);
            window.removeEventListener("blur", stop);
            stop();
        };
    }, [open]);

    React.useEffect(() => {
        if (!open) {
            return;
        }

        let buffer = "";

        const onKeyDown = (event: KeyboardEvent): void => {
            if (event.key.length === 1) {
                buffer = (buffer + event.key).slice(-SKIP_COOLDOWN_CODE.length);

                if (buffer === SKIP_COOLDOWN_CODE) {
                    setSecondsRemaining(0);
                    buffer = "";
                }
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return () => {
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [open]);

    return secondsRemaining;
};

const EnableSheet = ({open, loading, onCancel, onConfirm}: { open: boolean, loading: boolean, onCancel: () => void, onConfirm: () => void }): React.ReactElement => {
    const secondsRemaining = useCooldown(open);

    return (
        <Sheet open={open} onClose={onCancel} title="Are you sure you want to enable camera streaming?">
            <div className={styles.sheetBody}>
                <Markdown>{DuststreamingLecture}</Markdown>
                <div className={styles.sheetActions}>
                    <CapsuleButton onClick={onCancel} disabled={loading}>Cancel</CapsuleButton>
                    <CapsuleButton variant="primary" onClick={onConfirm} disabled={secondsRemaining > 0 || loading}>
                        {secondsRemaining > 0 ? `I understand (${secondsRemaining}s)` : "I understand"}
                    </CapsuleButton>
                </div>
            </div>
        </Sheet>
    );
};

const InstructionsSheet = ({open, onClose, binaryPath}: { open: boolean, onClose: () => void, binaryPath: string | undefined }): React.ReactElement => {
    return (
        <Sheet open={open} onClose={onClose} title="You're not done yet!">
            <div className={styles.sheetBody}>
                <Markdown>{DuststreamingInstallInstructions(binaryPath ?? "undefined")}</Markdown>
                <InfoBox variant="info">
                    <p>
                        <strong>Note</strong>: The slight clunkiness of this feature is not an oversight but by-design.<br/>
                        Valetudo could easily be doing all this for you, but then it would be a one-button, no-thinking, no-skillcheck spycam.<br/>
                        <br/>
                        It should go without saying that building one-button, no-thinking, no-skillcheck abuse tools is an unethical act not to be done by anyone with a desire to call themselves an adult.<br/>
                        Consequently, and making the subtext explicit here, wanting to &quot;helpfully&quot; pave over this engineered friction is either naive, careless, reckless or just straight dumb.<br/>
                        <br/>
                        For more information and additional thoughts, check out the <a target="_blank" rel="noopener noreferrer" href="https://github.com/Hypfer/Valetudo/releases/tag/2026.08.0">2026.08.0 release notes</a>, featuring the first release of this functionality.<br/>
                        (This box only exists because post-introduction, an unreasonable amount of people pinged me with &quot;Hey hypfer, look what I did! This is how you can make that easier for people!&quot;)
                    </p>
                </InfoBox>
                <div className={styles.sheetActions}>
                    <CapsuleButton variant="primary" onClick={onClose}>Understood</CapsuleButton>
                </div>
            </div>
        </Sheet>
    );
};

const duststreamerPathFor = (execPath: string | undefined): string | undefined => {
    if (!execPath) {
        return undefined;
    }

    const separator = execPath.includes("/") ? "/" : "\\";

    return execPath.slice(0, execPath.lastIndexOf(separator) + 1) + "duststreamer";
};

export const CameraStreamingRow = (): React.ReactElement => {
    const {data: properties, isPending: propertiesPending, isError: propertiesError} = useDuststreamingPropertiesQuery();
    const {data: configuration, isPending: configurationPending, isError: configurationError} = useDuststreamingConfigurationQuery();
    const {data: runtimeInfo} = useSystemRuntimeInfoQuery();
    const {mutate: updateConfiguration, isPending: configurationUpdating} = useDuststreamingConfigurationMutation();

    const [sheet, setSheet] = React.useState<"enable" | "disable" | "instructions" | undefined>(undefined);
    const close = (): void => setSheet(undefined);

    const enabled = configuration?.enabled === true;
    const duststreamerInstalled = properties?.duststreamerInstalled === true;

    let description: React.ReactNode;
    if (!enabled) {
        description = "See what your robot sees";
    } else if (!duststreamerInstalled) {
        description = (
            <button type="button" className={styles.inlineLink} onClick={() => setSheet("instructions")}>
                Setup incomplete
            </button>
        );
    } else {
        description = "Rockwell - Somebody's Watching Me ♫";
    }

    const error = propertiesError || configurationError;

    return (
        <>
            <SettingRow
                label="Camera Streaming"
                description={description}
                disabled={error}
                control={error ? <span className={styles.error}>Error</span> : (
                    <CapsuleButton
                        aria-haspopup="dialog"
                        disabled={properties === undefined || propertiesPending || configurationPending || configurationUpdating}
                        onClick={() => setSheet(enabled ? "disable" : "enable")}
                    >
                        {enabled ? "Disable" : "Enable"}
                    </CapsuleButton>
                )}
            />
            <EnableSheet
                open={sheet === "enable"}
                loading={configurationUpdating}
                onCancel={close}
                onConfirm={() => {
                    updateConfiguration({enabled: true});
                    setSheet(duststreamerInstalled ? undefined : "instructions");
                }}
            />
            <ConfirmSheet
                open={sheet === "disable"}
                title="Disable camera streaming?"
                body="This will also delete the duststreamer, so that it cannot be re-enabled with HTTP access alone."
                confirmLabel="Disable"
                destructive
                onCancel={close}
                onConfirm={() => {
                    close();
                    updateConfiguration({enabled: false});
                }}
            />
            <InstructionsSheet open={sheet === "instructions"} onClose={close} binaryPath={duststreamerPathFor(runtimeInfo?.execPath)}/>
        </>
    );
};
