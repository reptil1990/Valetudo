import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "./Icon";
import styles from "./PageHeader.module.css";

export interface PageHeaderProps {
    title: string;
    subtitle?: React.ReactNode;
    back?: boolean;
    actions?: React.ReactNode;
}

export const PageHeader = ({title, subtitle, back = false, actions}: PageHeaderProps): React.ReactElement => {
    const navigate = useNavigate();
    const location = useLocation();

    const goBack = (): void => {
        // "default" marks the entry the app was opened with; going back from there would leave the app
        if (location.key === "default") {
            navigate("/more");
        } else {
            navigate(-1);
        }
    };

    return (
        <header className={styles.header}>
            {back && (
                <button type="button" className={styles.back} aria-label="Back" onClick={goBack}>
                    <Icon name="back" size={20}/>
                </button>
            )}
            <div className={styles.text}>
                <h1 className={styles.title}>{title}</h1>
                {subtitle !== undefined && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            {actions !== undefined && <div className={styles.actions}>{actions}</div>}
        </header>
    );
};
