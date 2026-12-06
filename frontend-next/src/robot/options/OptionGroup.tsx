import React from "react";
import styles from "./options.module.css";

export interface OptionGroupProps {
    title: string;
    actions?: React.ReactNode;
    busy?: boolean;
    children: React.ReactNode;
}

export const OptionGroup = ({title, actions, busy = false, children}: OptionGroupProps): React.ReactElement => {
    const titleId = React.useId();

    return (
        <section aria-labelledby={titleId} aria-busy={busy || undefined} className={styles.group}>
            <div className={styles.groupHeader}>
                <h2 id={titleId} className={styles.groupTitle}>{title}</h2>
                {actions}
            </div>
            <div className={styles.groupBody}>{children}</div>
        </section>
    );
};
