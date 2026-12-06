import React from "react";
import styles from "./Markdown.module.css";
import { Skeleton } from "./Skeleton";

// react-markdown and its plugins are large and only a few pages show markdown, so they stay out of the main chunk
const MarkdownRenderer = React.lazy(() => import("./MarkdownRenderer"));

export interface MarkdownProps {
    children: string;
}

export const Markdown = ({children}: MarkdownProps): React.ReactElement => {
    return (
        <div className={styles.markdown}>
            <React.Suspense
                fallback={
                    <div className={styles.loading} aria-busy="true">
                        <Skeleton height={16}/>
                        <Skeleton height={16}/>
                        <Skeleton height={16} className={styles.shortLine}/>
                    </div>
                }
            >
                <MarkdownRenderer>{children}</MarkdownRenderer>
            </React.Suspense>
        </div>
    );
};
