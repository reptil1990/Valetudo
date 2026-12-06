import { Capability } from "@api/types";
import React from "react";
import { PageHeader, SegmentedControl, SegmentedControlOption, useMasonryGrid } from "../components";
import { OptionGroup } from "../robot/options/OptionGroup";
import optionStyles from "../robot/options/options.module.css";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import { ThemeSetting, useTheme } from "../shell/ThemeProvider";
import { CameraStreamingRow } from "./options/CameraStreamingRow";
import { DefaultUiRow, FriendlyNameRow, RestoreDefaultsRow, UpdateChannelRow } from "./options/ValetudoSettingRows";

const themeOptions: SegmentedControlOption<ThemeSetting>[] = [
    {value: "auto", label: "Auto"},
    {value: "light", label: "Light"},
    {value: "dark", label: "Dark"},
];

const ValetudoOptionsPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const [duststreamingSupported] = useCapabilitiesSupported(Capability.Duststreaming);
    const {setting, setSetting} = useTheme();

    return (
        <div className={optionStyles.page}>
            <PageHeader title="Valetudo options" subtitle="Tunables and actions provided by Valetudo" back/>
            <div ref={gridRef} className={optionStyles.grid}>
                <OptionGroup title="Configuration">
                    <RestoreDefaultsRow/>
                </OptionGroup>
                <OptionGroup title="General">
                    <FriendlyNameRow/>
                    <UpdateChannelRow/>
                    <DefaultUiRow/>
                </OptionGroup>
                {duststreamingSupported && (
                    <OptionGroup title="Camera">
                        <CameraStreamingRow/>
                    </OptionGroup>
                )}
                <OptionGroup title="Appearance">
                    <SegmentedControl aria-label="Theme" options={themeOptions} value={setting} onChange={setSetting}/>
                </OptionGroup>
            </div>
        </div>
    );
};

export default ValetudoOptionsPage;
