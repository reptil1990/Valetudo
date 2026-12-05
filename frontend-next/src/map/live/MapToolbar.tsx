import React from "react";
import { Link } from "react-router-dom";
import { CapsuleButton, Icon } from "../../components";
import styles from "./MapToolbar.module.css";

export interface MapToolbarProps {
    onFit: () => void;
}

const MapToolbar = ({onFit}: MapToolbarProps): React.ReactElement => {
    return (
        <div className={styles.toolbar} role="toolbar" aria-label="Map tools">
            <CapsuleButton icon="expand" aria-label="Fit map to view" title="Fit map to view" className={styles.button} onClick={onFit}/>
            <Link to="/" aria-label="Back to home" title="Back to home" className={styles.link}>
                <Icon name="home" size={18}/>
            </Link>
        </div>
    );
};

export default MapToolbar;
