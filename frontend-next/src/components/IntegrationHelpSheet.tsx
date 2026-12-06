import { useSnackbar } from "notistack";
import React from "react";
import { CapsuleButton } from "./CapsuleButton";
import { InfoBox } from "./InfoBox";
import { Sheet } from "./Sheet";
import styles from "./IntegrationHelpSheet.module.css";

export interface IntegrationHelpSheetProps {
    open: boolean;
    onClose: () => void;
    helperText: string;
    coordinatesWarning: boolean;
    /** Method and absolute URL, e.g. "PUT http://…/api/v2/robot/capabilities/GoToLocationCapability" */
    restEndpoint: string;
    /** undefined while the MQTT configuration loads */
    mqttTopic: string | undefined;
    mqttTopicError?: boolean;
    payload: string;
}

const selectContents = (element: HTMLElement): void => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
};

// The Clipboard API only exists in secure contexts, and Valetudo is usually opened over plain http
const useCopy = (): (text: string, element: HTMLElement | null) => void => {
    const {enqueueSnackbar} = useSnackbar();

    return React.useCallback((text, element) => {
        const fallback = (): void => {
            if (element === null) {
                return;
            }

            selectContents(element);

            let copied = false;
            try {
                copied = typeof document.execCommand === "function" && document.execCommand("copy");
            } catch {
                copied = false;
            }

            if (copied) {
                enqueueSnackbar("Copied to clipboard", {variant: "success"});
            } else {
                enqueueSnackbar("Selected. Copy it with your device's copy command.", {variant: "info"});
            }
        };

        if (window.isSecureContext && navigator.clipboard?.writeText !== undefined) {
            navigator.clipboard.writeText(text).then(() => {
                enqueueSnackbar("Copied to clipboard", {variant: "success"});
            }, fallback);
        } else {
            fallback();
        }
    }, [enqueueSnackbar]);
};

interface CopyableProps {
    label: string;
    copyLabel: string;
    text: string | undefined;
    placeholder?: string;
    block?: boolean;
    testId?: string;
}

const Copyable = ({label, copyLabel, text, placeholder, block = false, testId}: CopyableProps): React.ReactElement => {
    const copy = useCopy();
    const ref = React.useRef<HTMLPreElement>(null);
    const labelId = React.useId();

    return (
        <section className={styles.item} aria-labelledby={labelId}>
            <div className={styles.itemHeader}>
                <h3 id={labelId} className={styles.label}>{label}</h3>
                <CapsuleButton
                    aria-label={copyLabel}
                    title={copyLabel}
                    disabled={text === undefined}
                    onClick={() => {
                        if (text !== undefined) {
                            copy(text, ref.current);
                        }
                    }}
                >
                    Copy
                </CapsuleButton>
            </div>
            {text !== undefined ? (
                <pre ref={ref} className={block ? styles.payload : styles.code} data-testid={testId}>{text}</pre>
            ) : (
                <p className={styles.placeholder}>{placeholder}</p>
            )}
        </section>
    );
};

export const IntegrationHelpSheet = ({
    open,
    onClose,
    helperText,
    coordinatesWarning,
    restEndpoint,
    mqttTopic,
    mqttTopicError = false,
    payload,
}: IntegrationHelpSheetProps): React.ReactElement => {
    return (
        <Sheet open={open} onClose={onClose} title="Connect with other applications">
            <div className={styles.content}>
                <p className={styles.text}>{helperText}</p>
                {coordinatesWarning && (
                    <InfoBox variant="info">
                        Please note that the coordinates displayed here can become invalid if the underlying map changes.
                    </InfoBox>
                )}
                <Copyable label="REST endpoint" copyLabel="Copy REST endpoint" text={restEndpoint}/>
                <Copyable
                    label="MQTT topic"
                    copyLabel="Copy MQTT topic"
                    text={mqttTopic}
                    placeholder={mqttTopicError ? "Couldn't load the MQTT configuration" : "Loading…"}
                />
                <Copyable label="Payload" copyLabel="Copy payload" text={payload} block testId="integration-payload"/>
            </div>
        </Sheet>
    );
};
