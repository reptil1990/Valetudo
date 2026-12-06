import React from "react";
import { Icon } from "../../components";
import { cx } from "../../components/cx";
import styles from "./Rooms.module.css";

export interface RoomOptionProps {
    name: string;
    checked: boolean;
    /** Position in the cleaning order, only when the robot follows a custom order */
    order?: number;
    onToggle: () => void;
}

export const RoomOption = ({name, checked, order, onToggle}: RoomOptionProps): React.ReactElement => {
    const orderId = React.useId();

    return (
        <li className={styles.item}>
            <label className={cx(styles.room, checked && styles.checked)}>
                <input
                    type="checkbox"
                    className={styles.input}
                    checked={checked}
                    aria-describedby={order !== undefined ? orderId : undefined}
                    onChange={onToggle}
                />
                <span className={styles.name} title={name}>{name}</span>
                <span className={styles.indicator} aria-hidden="true">
                    {order !== undefined ? order : checked && <Icon name="check" size={16}/>}
                </span>
            </label>
            {order !== undefined && <span id={orderId} className={styles.visuallyHidden}>{`Order ${order}`}</span>}
        </li>
    );
};
