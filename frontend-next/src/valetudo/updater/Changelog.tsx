import React from "react";
import { Markdown } from "../../components";
import { cx } from "../../components/cx";
import optionStyles from "../../robot/options/options.module.css";
import styles from "./Updater.module.css";

export interface ChangelogProps {
    version: string | undefined;
    changelog: string;
    collapsed: boolean;
}

export const Changelog = ({version, changelog, collapsed}: ChangelogProps): React.ReactElement => {
    const titleId = React.useId();
    const title = `Changelog for Valetudo ${version ?? ""}`;

    return (
        <section aria-labelledby={titleId} className={cx(optionStyles.group, styles.wide)}>
            {collapsed ? (
                <details className={styles.details}>
                    <summary id={titleId} className={styles.summary}>{title}</summary>
                    <div className={styles.changelog}>
                        <Markdown>{changelog}</Markdown>
                    </div>
                </details>
            ) : (
                <>
                    <h2 id={titleId} className={optionStyles.groupTitle}>{title}</h2>
                    <div className={styles.changelog}>
                        <Markdown>{changelog}</Markdown>
                    </div>
                </>
            )}
        </section>
    );
};
