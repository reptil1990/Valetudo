import { useDuststreamingConfigurationQuery } from "@api/hooks";
import { Capability } from "@api/types";
import React from "react";
import { Link } from "react-router-dom";
import { SegmentedControl, SegmentedControlOption } from "../components";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import { ClassicLink } from "../shell/ClassicLink";
import { ThemeSetting, useTheme } from "../shell/ThemeProvider";
import styles from "./MorePage.module.css";
import pageStyles from "./Page.module.css";

interface Destination {
    to: string;
    label: string;
    /** A page of this UI instead of the classic one */
    internal?: boolean;
    requires?: { capabilities: Capability[], type: "allof" | "anyof" };
}

interface Group {
    title: string;
    entries: Destination[];
}

// Mirrors the classic UI's menu (frontend/src/components/ValetudoAppBar.tsx)
const groups: Group[] = [
    {
        title: "Robot",
        entries: [
            {to: "/robot/consumables", label: "Consumables", requires: {capabilities: [Capability.ConsumableMonitoring], type: "allof"}},
            {
                to: "/robot/manual_control",
                label: "Manual control",
                requires: {capabilities: [Capability.ManualControl, Capability.HighResolutionManualControl], type: "anyof"},
            },
            {to: "/robot/total_statistics", label: "Statistics", requires: {capabilities: [Capability.TotalStatistics], type: "allof"}},
            {to: "/robot/camera", label: "Camera", requires: {capabilities: [Capability.Duststreaming], type: "allof"}},
        ],
    },
    {
        title: "Options",
        entries: [
            {
                to: "/map/edit",
                label: "Edit map",
                internal: true,
                requires: {
                    capabilities: [
                        Capability.MapSegmentEdit,
                        Capability.MapSegmentRename,
                        Capability.CombinedVirtualRestrictions,
                        Capability.MapAnnotations,
                    ],
                    type: "anyof",
                },
            },
            {
                to: "/options/map_management",
                label: "Map",
                requires: {
                    capabilities: [
                        Capability.PersistentMapControl,
                        Capability.MappingPass,
                        Capability.MapReset,
                        Capability.MapSegmentEdit,
                        Capability.MapSegmentRename,
                        Capability.CombinedVirtualRestrictions,
                        Capability.MapAnnotations,
                    ],
                    type: "anyof",
                },
            },
            {to: "/options/connectivity", label: "Connectivity"},
            {to: "/options/robot", label: "Robot"},
            {to: "/options/valetudo", label: "Valetudo"},
        ],
    },
    {
        title: "Misc",
        entries: [
            {to: "/valetudo/timers", label: "Timers"},
            {to: "/valetudo/log", label: "Log"},
            {to: "/valetudo/updater", label: "Updater"},
            {to: "/valetudo/system_information", label: "System Information"},
            {to: "/valetudo/help", label: "General Help"},
            {to: "/valetudo/about", label: "About Valetudo"},
        ],
    },
];

const externalLinks = [
    {href: "../swagger/", label: "Swagger UI"},
    {href: "https://valetudo.cloud", label: "Docs"},
    {href: "https://github.com/Hypfer/Valetudo", label: "Hypfer/Valetudo"},
    {href: "https://github.com/sponsors/Hypfer", label: "Donate"},
];

const themeOptions: SegmentedControlOption<ThemeSetting>[] = [
    {value: "auto", label: "Auto"},
    {value: "light", label: "Light"},
    {value: "dark", label: "Dark"},
];

const allCapabilities = Object.values(Capability);

const Section = ({title, children}: { title: string, children: React.ReactNode }): React.ReactElement => {
    return (
        <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{title}</h2>
            {children}
        </section>
    );
};

const MorePage = (): React.ReactElement => {
    const {setting, setSetting} = useTheme();
    const flags = useCapabilitiesSupported(...allCapabilities);
    const supported = allCapabilities.filter((_, index) => flags[index]);
    const duststreamingSupported = supported.includes(Capability.Duststreaming);
    const {data: duststreamingConfiguration} = useDuststreamingConfigurationQuery({enabled: duststreamingSupported});

    const isVisible = (entry: Destination): boolean => {
        // The classic UI only lists the camera while dust streaming is switched on
        if (entry.to === "/robot/camera" && duststreamingConfiguration?.enabled !== true) {
            return false;
        }
        if (!entry.requires) {
            return true;
        }

        const has = (capability: Capability): boolean => supported.includes(capability);

        return entry.requires.type === "allof" ? entry.requires.capabilities.every(has) : entry.requires.capabilities.some(has);
    };

    return (
        <div className={pageStyles.page}>
            <h1 className={pageStyles.heading}>More</h1>
            <div className={styles.sections}>
                <Section title="Appearance">
                    <div className={styles.body}>
                        <SegmentedControl aria-label="Theme" options={themeOptions} value={setting} onChange={setSetting}/>
                    </div>
                </Section>

                <Section title="Classic UI">
                    <ul className={styles.list}>
                        <li>
                            <a href="../" className={styles.row}>Back to classic UI</a>
                        </li>
                    </ul>
                </Section>

                {groups.map(group => {
                    const entries = group.entries.filter(isVisible);
                    if (entries.length === 0) {
                        return null;
                    }

                    return (
                        <Section key={group.title} title={group.title}>
                            <ul className={styles.list}>
                                {entries.map(entry => (
                                    <li key={entry.to}>
                                        {entry.internal ? (
                                            <Link to={entry.to} className={styles.row}>{entry.label}</Link>
                                        ) : (
                                            <ClassicLink to={entry.to} className={styles.row}>{entry.label}</ClassicLink>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </Section>
                    );
                })}

                <Section title="Links">
                    <ul className={styles.list}>
                        {externalLinks.map(link => (
                            <li key={link.href}>
                                <a href={link.href} target="_blank" rel="noopener noreferrer" className={styles.row}>
                                    {link.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </Section>
            </div>
        </div>
    );
};

export default MorePage;
