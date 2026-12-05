import React from "react";
import { CapsuleButton } from "./CapsuleButton";
import { cx } from "./cx";
import { Icon, IconName } from "./Icon";
import { Skeleton } from "./Skeleton";
import styles from "./Tile.module.css";

export interface TileProps {
    title?: React.ReactNode;
    icon?: IconName;
    span?: 1 | 2;
    onClick?: () => void;
    state?: "ready" | "loading" | "error";
    onRetry?: () => void;
    className?: string;
    children?: React.ReactNode;
}

export const Tile = ({
    title,
    icon,
    span = 1,
    onClick,
    state = "ready",
    onRetry,
    className,
    children,
}: TileProps): React.ReactElement => {
    // Loading and error tiles are not clickable, which also keeps the Retry button from nesting inside a button
    const interactive = onClick !== undefined && state === "ready";
    const BlockTag = interactive ? "span" : "div";

    let content: React.ReactNode;
    if (state === "loading") {
        content = (
            <BlockTag className={styles.loading}>
                <Skeleton height={22}/>
                <Skeleton height={14} className={styles.shortSkeleton}/>
            </BlockTag>
        );
    } else if (state === "error") {
        content = (
            <BlockTag className={styles.error}>
                <span>Couldn&apos;t load</span>
                {onRetry && <CapsuleButton icon="retry" onClick={onRetry}>Retry</CapsuleButton>}
            </BlockTag>
        );
    } else {
        content = <BlockTag className={styles.content}>{children}</BlockTag>;
    }

    const inner = (
        <>
            {(icon || title !== undefined) && (
                <span className={styles.header}>
                    {icon && (
                        <span className={styles.badge}>
                            <Icon name={icon} size={20}/>
                        </span>
                    )}
                    {title !== undefined && <span className={styles.title}>{title}</span>}
                </span>
            )}
            {content}
        </>
    );

    const classes = cx(styles.tile, span === 2 && styles.span2, interactive && styles.interactive, className);

    if (interactive) {
        return (
            <button type="button" className={classes} onClick={onClick}>
                {inner}
            </button>
        );
    }

    return (
        <div className={classes} aria-busy={state === "loading" || undefined}>
            {inner}
        </div>
    );
};
