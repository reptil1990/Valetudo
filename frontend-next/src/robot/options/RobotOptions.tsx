import React from "react";
import { PageHeader, useMasonryGrid } from "../../components";
import { useCapabilitiesSupported } from "../../shell/CapabilitiesProvider";
import { OptionGroup } from "./OptionGroup";
import styles from "./options.module.css";
import { robotOptionCapabilities, robotOptionGroups } from "./robotSettings";
import { Supported } from "./rows";

const RobotOptions = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const flags = useCapabilitiesSupported(...robotOptionCapabilities);
    const supported: Supported = capability => flags[robotOptionCapabilities.indexOf(capability)] === true;

    const groups = robotOptionGroups.map(group => {
        const sections = group.sections
            .map(section => section.filter(entry => entry.capabilities.some(supported)))
            .filter(section => section.length > 0);

        return {title: group.title, sections: sections};
    }).filter(group => group.sections.length > 0);

    return (
        <div className={styles.page}>
            <PageHeader title="Robot options" subtitle="Tunables and actions provided by the robot's firmware" back/>
            {groups.length > 0 && (
                <div ref={gridRef} className={styles.grid}>
                    {groups.map(group => (
                        <OptionGroup key={group.title} title={group.title}>
                            {group.sections.map((section, sectionIndex) => (
                                <div key={sectionIndex} className={styles.section}>
                                    {section.map(entry => (
                                        <React.Fragment key={entry.capabilities[0]}>{entry.render(supported)}</React.Fragment>
                                    ))}
                                </div>
                            ))}
                        </OptionGroup>
                    ))}
                </div>
            )}
        </div>
    );
};

export default RobotOptions;
