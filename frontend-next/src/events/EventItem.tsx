import { ConsumableSubType, ConsumableType, ValetudoEvent, ValetudoEventInteraction } from "@api/types";
import { format8601Ish, formatRelative, getConsumableName } from "@classic/utils";
import React from "react";
import { CapsuleButton } from "../components";
import { cx } from "../components/cx";
import styles from "./Events.module.css";

type Interaction = ValetudoEventInteraction["interaction"];

interface EventAction {
    label: string;
    interaction: Interaction;
    primary?: boolean;
}

interface EventView {
    message: React.ReactNode;
    tone?: "error";
    actions: EventAction[];
}

const dismiss: EventAction[] = [{label: "Dismiss", interaction: "ok"}];

// Texts and interactions of frontend/src/components/ValetudoEventControls.tsx
const views: Record<string, (event: ValetudoEvent) => EventView | string> = {
    ConsumableDepletedValetudoEvent: event => {
        if (!event.type || !event.subType) {
            return "Consumable without type/subType depleted";
        }

        return {
            message: (
                <>The consumable <em>{getConsumableName(event.type as ConsumableType, event.subType as ConsumableSubType)}</em> is depleted</>
            ),
            actions: [{label: "Reset", interaction: "reset"}],
        };
    },
    ErrorStateValetudoEvent: event => {
        return {message: `An error occurred: ${event.message || "Unknown error"}`, tone: "error", actions: dismiss};
    },
    PendingMapChangeValetudoEvent: () => {
        return {
            message: "A map change is pending. Do you want to accept the new map?",
            actions: [{label: "Yes", interaction: "yes", primary: true}, {label: "No", interaction: "no"}],
        };
    },
    DustBinFullValetudoEvent: () => {
        return {message: "The dust bin is full. Please empty it.", actions: dismiss};
    },
    MopAttachmentReminderValetudoEvent: () => {
        return {message: "The mop is still attached to the robot.", actions: dismiss};
    },
    MissingResourceValetudoEvent: event => {
        return {message: event.message, actions: dismiss};
    },
    ValetudoUpdatedValetudoEvent: event => {
        return {
            message: `Valetudo was successfully updated from '${event.previousVersion ?? "unknown"}' to '${event.newVersion ?? "unknown"}'.`,
            actions: dismiss,
        };
    },
    ValetudoRuntimeErrorValetudoEvent: event => {
        return {
            message: (
                <>
                    Valetudo ran into a problem and reincarnated itself. This should never happen.<br/><br/>
                    {event.description ? event.description : `Reason: ${event.reason}`}
                </>
            ),
            tone: "error",
            actions: dismiss,
        };
    },
};

export interface EventItemProps {
    event: ValetudoEvent;
    onInteract: (interaction: Interaction) => void;
}

export const EventItem = ({event, onInteract}: EventItemProps): React.ReactElement => {
    const known = Object.prototype.hasOwnProperty.call(views, event.__class);
    const view = known ? views[event.__class](event) : `Unknown event type: ${event.__class}`;

    if (typeof view === "string") {
        return <li className={cx(styles.item, styles.error)}>{view}</li>;
    }

    return (
        <li className={cx(styles.item, event.processed && styles.processed)}>
            <div className={styles.text}>
                <time dateTime={event.timestamp} title={format8601Ish(new Date(event.timestamp))} className={styles.time}>
                    {formatRelative(event.timestamp)}
                </time>
                <p className={cx(styles.message, view.tone === "error" && !event.processed && styles.error)}>{view.message}</p>
            </div>
            <div className={styles.actions}>
                {view.actions.map(action => (
                    <CapsuleButton
                        key={action.interaction}
                        variant={action.primary ? "primary" : "glass"}
                        disabled={event.processed}
                        onClick={() => {
                            onInteract(action.interaction);
                        }}
                    >
                        {action.label}
                    </CapsuleButton>
                ))}
            </div>
        </li>
    );
};
