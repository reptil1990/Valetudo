import { useSetQuirkValueMutation } from "@api/hooks";
import { Quirk } from "@api/types";
import React from "react";
import { CapsuleButton, SelectSheet, SettingRow } from "../../components";

export const QuirkRow = ({quirk}: { quirk: Quirk }): React.ReactElement => {
    const {mutate: setQuirkValue, isPending: quirkValueSetting} = useSetQuirkValueMutation();
    const [open, setOpen] = React.useState(false);

    return (
        <SettingRow
            label={quirk.title}
            description={quirk.description}
            control={
                <>
                    <CapsuleButton aria-haspopup="dialog" loading={quirkValueSetting} onClick={() => setOpen(true)}>
                        {quirk.value}
                    </CapsuleButton>
                    <SelectSheet
                        open={open}
                        onClose={() => setOpen(false)}
                        title={quirk.title}
                        options={quirk.options.map(option => ({value: option, label: option}))}
                        value={quirk.value}
                        onSelect={value => setQuirkValue({id: quirk.id, value: value})}
                    />
                </>
            }
        />
    );
};
