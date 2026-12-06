import { LogLine } from "@api/types";
import React from "react";
import styles from "./Log.module.css";

// Sub-pixel scroll positions on scaled displays never hit the exact bottom
const BOTTOM_TOLERANCE = 4;

export const LogViewer = ({lines}: { lines: LogLine[] }): React.ReactElement => {
    const ref = React.useRef<HTMLDivElement>(null);
    const [atBottom, setAtBottom] = React.useState(true);

    React.useEffect(() => {
        const element = ref.current;
        if (element !== null && atBottom) {
            element.scrollTop = element.scrollHeight;
        }
    }, [lines, atBottom]);

    return (
        <div
            ref={ref}
            role="log"
            aria-live="off"
            aria-label="Log"
            tabIndex={0}
            className={styles.viewer}
            onScroll={() => {
                const element = ref.current;
                if (element !== null) {
                    setAtBottom(element.scrollHeight - element.scrollTop - element.clientHeight <= BOTTOM_TOLERANCE);
                }
            }}
        >
            {lines.map((line, index) => (
                // The trailing spaces keep the fields apart when the log is copied
                <div key={index} className={styles.line} data-testid="log-line" data-level={line.level}>
                    <span className={styles.metadata}>
                        <span className={styles.timestamp}>{line.timestamp.toISOString()} </span>
                        <span className={styles.level}>{line.level} </span>
                    </span>
                    <span className={styles.content}>{line.content}</span>
                </div>
            ))}
        </div>
    );
};
