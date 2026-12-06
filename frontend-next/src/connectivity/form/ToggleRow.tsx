import React from "react";
import { SettingRow, Switch } from "../../components";

export interface ToggleRowProps {
    label: string;
    description?: React.ReactNode;
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
}

export const ToggleRow = ({label, description, checked, onChange, disabled = false}: ToggleRowProps): React.ReactElement => {
    return (
        <SettingRow
            label={label}
            description={description}
            disabled={disabled}
            control={<Switch label={label} hideLabel checked={checked} disabled={disabled} onChange={onChange}/>}
        />
    );
};
