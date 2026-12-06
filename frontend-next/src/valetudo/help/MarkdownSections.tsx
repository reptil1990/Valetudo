import React from "react";
import { Markdown } from "../../components";
import optionStyles from "../../robot/options/options.module.css";
import styles from "./Help.module.css";
import { splitSections } from "./splitSections";

export const MarkdownSections = ({markdown}: { markdown: string }): React.ReactElement => {
    const sections = React.useMemo(() => splitSections(markdown), [markdown]);

    return (
        <>
            {sections.map((section, index) => (
                <MarkdownSection key={index} title={section.title} body={section.body}/>
            ))}
        </>
    );
};

const MarkdownSection = ({title, body}: { title: string | undefined, body: string }): React.ReactElement => {
    const titleId = React.useId();

    return (
        <section aria-labelledby={title !== undefined ? titleId : undefined} className={optionStyles.group}>
            {title !== undefined && <h2 id={titleId} className={styles.title}>{title}</h2>}
            <div className={styles.text}>
                <Markdown>{body}</Markdown>
            </div>
        </section>
    );
};
