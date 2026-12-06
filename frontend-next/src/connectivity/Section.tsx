import React from "react";
import { cx } from "../components/cx";
import styles from "./connectivity.module.css";

export interface SectionProps {
    title: string;
    busy?: boolean;
    className?: string;
    children: React.ReactNode;
}

export const Section = ({title, busy = false, className, children}: SectionProps): React.ReactElement => {
    const titleId = React.useId();

    return (
        <section aria-labelledby={titleId} aria-busy={busy || undefined} className={cx(styles.section, className)}>
            <h2 id={titleId} className={styles.sectionTitle}>{title}</h2>
            <div className={styles.sectionBody}>{children}</div>
        </section>
    );
};

export type StatusTone = "ok" | "warn" | "danger" | "neutral";

export interface StatusLineProps {
    tone: StatusTone;
    title: string;
    children?: React.ReactNode;
}

// The old pages' large state icon and headline; the dot only repeats what the title says
export const StatusLine = ({tone, title, children}: StatusLineProps): React.ReactElement => {
    return (
        <div className={styles.status}>
            <span className={cx(styles.dot, tone !== "neutral" && styles[tone])} aria-hidden="true"/>
            <div className={styles.statusText}>
                <p className={styles.statusTitle}>{title}</p>
                {children}
            </div>
        </div>
    );
};
