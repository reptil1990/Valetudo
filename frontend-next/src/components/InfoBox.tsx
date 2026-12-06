import React from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";
import styles from "./InfoBox.module.css";

export interface InfoBoxProps {
    variant: "info" | "warning" | "error";
    title?: string;
    children: React.ReactNode;
}

export const InfoBox = ({variant, title, children}: InfoBoxProps): React.ReactElement => {
    const titleId = React.useId();

    return (
        <div
            role="note"
            aria-labelledby={title !== undefined ? titleId : undefined}
            data-variant={variant}
            className={cx(styles.box, styles[variant])}
        >
            <Icon name={variant} size={22} className={styles.icon}/>
            <div className={styles.body}>
                {title !== undefined && <p id={titleId} className={styles.title}>{title}</p>}
                <div className={styles.content}>{children}</div>
            </div>
        </div>
    );
};
