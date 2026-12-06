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
    /** "app": a page of this UI; "classic": a page of the classic UI (default); "url": a plain link */
    kind?: "app" | "classic" | "url";
    requires?: { capabilities: Capability[], type: "allof" | "anyof" };
}

interface Group {
    title: string;
    entries: Destination[];
}

const mapEditCapabilities = [
    Capability.MapSegmentEdit,
    Capability.MapSegmentRename,
    Capability.CombinedVirtualRestrictions,
    Capability.MapAnnotations,
];

// Gating mirrors the classic UI's menu (frontend/src/components/ValetudoAppBar.tsx) and robot options page
const groups: Group[] = [
    {
        title: "Robot",
        entries: [
            {to: "/consumables", label: "Consumables", kind: "app", requires: {capabilities: [Capability.ConsumableMonitoring], type: "allof"}},
            {
                to: "/drive",
                label: "Drive",
                kind: "app",
                requires: {capabilities: [Capability.ManualControl, Capability.HighResolutionManualControl], type: "anyof"},
            },
            {to: "/statistics", label: "Statistics", kind: "app", requires: {capabilities: [Capability.TotalStatistics], type: "allof"}},
            {to: "/camera", label: "Camera", kind: "app", requires: {capabilities: [Capability.Duststreaming], type: "allof"}},
        ],
    },
    {
        title: "Map",
        entries: [
            {to: "/map/edit", label: "Edit map", kind: "app", requires: {capabilities: mapEditCapabilities, type: "anyof"}},
            {
                to: "/options/map_management",
                label: "Map options",
                requires: {
                    capabilities: [Capability.PersistentMapControl, Capability.MappingPass, Capability.MapReset, ...mapEditCapabilities],
                    type: "anyof",
                },
            },
        ],
    },
    {
        title: "Options",
        entries: [
            {to: "/options/robot", label: "Robot", kind: "app"},
            {
                to: "/options/robot/system",
                label: "System options",
                kind: "app",
                requires: {
                    capabilities: [
                        Capability.SpeakerVolumeControl,
                        Capability.SpeakerTest,
                        Capability.VoicePackManagement,
                        Capability.DoNotDisturb,
                    ],
                    type: "anyof",
                },
            },
            {to: "/options/robot/quirks", label: "Quirks", kind: "app", requires: {capabilities: [Capability.Quirks], type: "allof"}},
            {to: "/options/connectivity", label: "Connectivity"},
            {to: "/options/valetudo", label: "Valetudo"},
        ],
    },
    {
        title: "Valetudo",
        entries: [
            {to: "/valetudo/timers", label: "Timers"},
            {to: "/valetudo/log", label: "Log"},
            {to: "/valetudo/updater", label: "Updater"},
            {to: "/valetudo/system_information", label: "System Information"},
            {to: "/valetudo/help", label: "General Help"},
            {to: "/valetudo/about", label: "About Valetudo"},
            {to: "../", label: "Back to classic UI", kind: "url"},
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
    const titleId = React.useId();

    return (
        <section className={styles.section} aria-labelledby={titleId}>
            <h2 id={titleId} className={styles.sectionTitle}>{title}</h2>
            {children}
        </section>
    );
};

const EntryLink = ({entry}: { entry: Destination }): React.ReactElement => {
    switch (entry.kind) {
        case "app":
            return <Link to={entry.to} className={styles.row}>{entry.label}</Link>;
        case "url":
            return <a href={entry.to} className={styles.row}>{entry.label}</a>;
        default:
            return <ClassicLink to={entry.to} className={styles.row}>{entry.label}</ClassicLink>;
    }
};

const MorePage = (): React.ReactElement => {
    const {setting, setSetting} = useTheme();
    const flags = useCapabilitiesSupported(...allCapabilities);
    const supported = allCapabilities.filter((_, index) => flags[index]);
    const duststreamingSupported = supported.includes(Capability.Duststreaming);
    const {data: duststreamingConfiguration} = useDuststreamingConfigurationQuery({enabled: duststreamingSupported});

    const isVisible = (entry: Destination): boolean => {
        // The classic UI only lists the camera while dust streaming is switched on
        if (entry.to === "/camera" && duststreamingConfiguration?.enabled !== true) {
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
                                        <EntryLink entry={entry}/>
                                    </li>
                                ))}
                            </ul>
                        </Section>
                    );
                })}

                <Section title="Appearance">
                    <div className={styles.body}>
                        <SegmentedControl aria-label="Theme" options={themeOptions} value={setting} onChange={setSetting}/>
                    </div>
                </Section>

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
