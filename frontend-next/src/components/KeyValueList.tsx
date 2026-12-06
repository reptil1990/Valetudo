import React from "react";
import styles from "./KeyValueList.module.css";

export interface KeyValueListItem {
    label: string;
    value: React.ReactNode;
}

export interface KeyValueListProps {
    items: KeyValueListItem[];
}

export const KeyValueList = ({items}: KeyValueListProps): React.ReactElement => {
    return (
        <dl className={styles.list}>
            {items.map((item, index) => (
                <div key={index} className={styles.row}>
                    <dt className={styles.label}>{item.label}</dt>
                    <dd className={styles.value}>{item.value}</dd>
                </div>
            ))}
        </dl>
    );
};
