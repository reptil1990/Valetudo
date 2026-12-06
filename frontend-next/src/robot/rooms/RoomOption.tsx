import React from "react";
import { describeColor, Icon } from "../../components";
import { cx } from "../../components/cx";
import styles from "./Rooms.module.css";

export interface RoomOptionProps {
    id: string;
    name: string;
    checked: boolean;
    /** Position in the cleaning order, only when the robot follows a custom order */
    order?: number;
    onToggle: () => void;
    /** The room's chosen map colour, undefined for automatic */
    color: string | undefined;
    /** Disabled until the robot's colours are known, because saving replaces all of them */
    colorDisabled: boolean;
    onColorClick: () => void;
}

export const RoomOption = ({
    id,
    name,
    checked,
    order,
    onToggle,
    color,
    colorDisabled,
    onColorClick,
}: RoomOptionProps): React.ReactElement => {
    const orderId = React.useId();
    const colorId = React.useId();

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
            {/* Outside the label, so a tap changes the colour without toggling the room */}
            <button
                type="button"
                className={styles.swatch}
                aria-label={`Colour of ${name}`}
                aria-describedby={colorId}
                aria-haspopup="dialog"
                disabled={colorDisabled}
                onClick={onColorClick}
            >
                <span
                    data-testid={`swatch-${id}`}
                    data-automatic={color === undefined}
                    className={cx(styles.swatchDot, color === undefined && styles.swatchAuto)}
                    style={color !== undefined ? {backgroundColor: color} : undefined}
                    aria-hidden="true"
                />
            </button>
            <span id={colorId} hidden>{describeColor(color)}</span>
            {order !== undefined && <span id={orderId} className={styles.visuallyHidden}>{`Order ${order}`}</span>}
        </li>
    );
};
