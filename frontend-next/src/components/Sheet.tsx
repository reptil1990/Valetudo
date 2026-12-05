import React from "react";
import { createPortal } from "react-dom";
import { cx } from "./cx";
import { Icon } from "./Icon";
import styles from "./Sheet.module.css";

export interface SheetProps {
    open: boolean;
    onClose: () => void;
    title: string;
    className?: string;
    children: React.ReactNode;
}

const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

export const Sheet = ({open, onClose, title, className, children}: SheetProps): React.ReactElement | null => {
    const panelRef = React.useRef<HTMLDivElement>(null);
    const titleId = React.useId();
    const onCloseRef = React.useRef(onClose);

    React.useEffect(() => {
        onCloseRef.current = onClose;
    });

    React.useEffect(() => {
        if (!open) {
            return;
        }

        const previouslyFocused = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        panelRef.current?.focus();

        const onKeyDown = (event: KeyboardEvent): void => {
            if (event.key === "Escape") {
                event.preventDefault();
                onCloseRef.current();
                return;
            }

            const panel = panelRef.current;
            if (event.key !== "Tab" || !panel) {
                return;
            }

            const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
            if (focusables.length === 0) {
                event.preventDefault();
                return;
            }

            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const active = document.activeElement;

            if (event.shiftKey && (active === first || active === panel || !panel.contains(active))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = previousOverflow;
            previouslyFocused?.focus?.();
        };
    }, [open]);

    if (!open) {
        return null;
    }

    return createPortal(
        <div className={styles.layer}>
            <div className={styles.backdrop} data-testid="sheet-backdrop" onClick={onClose}/>
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className={cx(styles.panel, className)}
            >
                <div className={styles.header}>
                    <h2 id={titleId} className={styles.title}>{title}</h2>
                    <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
                        <Icon name="close" size={18}/>
                    </button>
                </div>
                <div className={styles.body}>{children}</div>
            </div>
        </div>,
        document.body
    );
};
