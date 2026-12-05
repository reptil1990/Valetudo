import React from "react";
import { cx } from "./cx";
import { Icon, IconName } from "./Icon";
import styles from "./CapsuleButton.module.css";

export interface CapsuleButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
    variant?: "primary" | "glass";
    size?: "md" | "lg";
    icon?: IconName;
    loading?: boolean;
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

export const CapsuleButton = ({
    variant = "glass",
    size = "md",
    icon,
    disabled,
    loading = false,
    onClick,
    className,
    children,
    type = "button",
    ...rest
}: CapsuleButtonProps): React.ReactElement => {
    let leading: React.ReactNode = null;
    if (loading) {
        leading = <span className={styles.spinner} aria-hidden="true"/>;
    } else if (icon) {
        leading = <Icon name={icon} size={size === "lg" ? 20 : 18}/>;
    }

    return (
        <button
            {...rest}
            type={type}
            className={cx(styles.button, styles[variant], styles[size], children === undefined && styles.iconOnly, className)}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            onClick={onClick}
        >
            {leading}
            {children !== undefined && <span className={styles.label}>{children}</span>}
        </button>
    );
};
