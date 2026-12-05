import React from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";
import styles from "./Toast.module.css";

export type ToastVariant = "default" | "success" | "error" | "info";

interface OwnToastProps {
    variant?: ToastVariant;
    message: React.ReactNode;
    onClose?: () => void;
    className?: string;
    style?: React.CSSProperties;
}

// notistack hands every snackbar option to its custom components; they are accepted and dropped
export type ToastProps = OwnToastProps & Record<string, unknown>;

// Typed through a cast because forwardRef would erase the known props of a type with an index signature
export const Toast = React.forwardRef<HTMLDivElement, OwnToastProps>(function Toast(
    {variant = "default", message, onClose, className, style},
    ref
) {
    return (
        <div
            ref={ref}
            role={variant === "error" ? "alert" : "status"}
            className={cx(styles.toast, className)}
            style={style}
        >
            <span className={cx(styles.dot, styles[variant])} aria-hidden="true"/>
            <span className={styles.message}>{message}</span>
            {onClose && (
                <button type="button" className={styles.dismiss} aria-label="Dismiss" onClick={onClose}>
                    <Icon name="close" size={16}/>
                </button>
            )}
        </div>
    );
}) as React.ForwardRefExoticComponent<ToastProps & React.RefAttributes<HTMLDivElement>>;
