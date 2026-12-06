import { MQTTStatus } from "@api/types";
import { convertBytesToHumans } from "@classic/utils";
import React from "react";
import { KeyValueList, KeyValueListItem, Skeleton } from "../../components";
import styles from "../connectivity.module.css";
import { Section, StatusLine } from "../Section";
import { mqttStateLabel, mqttStateTone } from "./mqttForm";

const Stats = ({title, items}: { title: string, items: KeyValueListItem[] }): React.ReactElement => {
    const titleId = React.useId();

    return (
        <section aria-labelledby={titleId} className={styles.stats}>
            <h3 id={titleId} className={styles.subTitle}>{title}</h3>
            <KeyValueList items={items}/>
        </section>
    );
};

export interface MqttStatusSectionProps {
    status: MQTTStatus | undefined;
    pending: boolean;
    error: boolean;
}

export const MqttStatusSection = ({status, pending, error}: MqttStatusSectionProps): React.ReactElement => {
    let content: React.ReactNode;

    if (error) {
        content = <p className={styles.error}>Error loading MQTT status</p>;
    } else if (pending || !status) {
        content = <Skeleton height={64}/>;
    } else {
        content = (
            <>
                <StatusLine tone={mqttStateTone(status.state)} title={mqttStateLabel(status.state)}/>
                <Stats
                    title="Message Statistics"
                    items={[
                        {label: "Messages Sent", value: status.stats.messages.count.sent.toString()},
                        {label: "Bytes Sent", value: convertBytesToHumans(status.stats.messages.bytes.sent)},
                        {label: "Messages Received", value: status.stats.messages.count.received.toString()},
                        {label: "Bytes Received", value: convertBytesToHumans(status.stats.messages.bytes.received)},
                    ]}
                />
                <Stats
                    title="Connection Statistics"
                    items={[
                        {label: "Connects", value: status.stats.connection.connects.toString()},
                        {label: "Disconnects", value: status.stats.connection.disconnects.toString()},
                        {label: "Reconnects", value: status.stats.connection.reconnects.toString()},
                        {label: "Errors", value: status.stats.connection.errors.toString()},
                    ]}
                />
            </>
        );
    }

    return <Section title="Status" busy={pending && !error}>{content}</Section>;
};
