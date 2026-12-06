import React from "react";
import styles from "./Timers.module.css";

export interface SelectOption {
    value: string;
    label: string;
}

export interface SelectProps {
    label: string;
    value: string;
    options: SelectOption[];
    onChange: (value: string) => void;
    /** Shown while value matches none of the options */
    placeholder?: string;
}

// A native select: unlike the SelectSheet it can sit inside the editor sheet without stacking a second sheet on top
export const Select = ({label, value, options, onChange, placeholder}: SelectProps): React.ReactElement => {
    const id = React.useId();

    return (
        <div className={styles.field}>
            <label htmlFor={id} className={styles.fieldLabel}>{label}</label>
            <span className={styles.selectWrap}>
                <select
                    id={id}
                    className={styles.select}
                    value={value}
                    onChange={event => onChange(event.target.value)}
                >
                    {placeholder !== undefined && <option value="" disabled>{placeholder}</option>}
                    {options.map(option => {
                        return <option key={option.value} value={option.value}>{option.label}</option>;
                    })}
                </select>
            </span>
        </div>
    );
};
