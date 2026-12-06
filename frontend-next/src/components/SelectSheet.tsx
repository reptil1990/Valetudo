import React from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import styles from "./SelectSheet.module.css";

export interface SelectSheetOption<T extends string> {
    value: T;
    label: string;
    description?: string;
}

export interface SelectSheetProps<T extends string> {
    open: boolean;
    onClose: () => void;
    title: string;
    options: SelectSheetOption<T>[];
    value: T | undefined;
    onSelect: (value: T) => void;
}

export const SelectSheet = <T extends string>({
    open,
    onClose,
    title,
    options,
    value,
    onSelect,
}: SelectSheetProps<T>): React.ReactElement => {
    return (
        <Sheet open={open} onClose={onClose} title={title}>
            <ul className={styles.list}>
                {options.map(option => {
                    const selected = option.value === value;

                    return (
                        <li key={option.value}>
                            <button
                                type="button"
                                className={cx(styles.option, selected && styles.selected)}
                                aria-pressed={selected}
                                onClick={() => {
                                    onSelect(option.value);
                                    onClose();
                                }}
                            >
                                <span className={styles.text}>
                                    <span className={styles.label}>{option.label}</span>
                                    {option.description !== undefined && (
                                        <span className={styles.description}>{option.description}</span>
                                    )}
                                </span>
                                <span className={styles.check} aria-hidden="true">
                                    {selected && <Icon name="check" size={20}/>}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </Sheet>
    );
};
