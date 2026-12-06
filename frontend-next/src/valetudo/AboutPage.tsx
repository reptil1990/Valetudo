import { useValetudoVersionQuery } from "@api/hooks";
import logoUrl from "@classic/assets/icons/valetudo_logo_with_name.svg";
import { AboutText } from "@classic/valetudo/res/AboutText";
import React from "react";
import { InfoBox, KeyValueList, PageHeader, Skeleton, useMasonryGrid } from "../components";
import { OptionGroup } from "../robot/options/OptionGroup";
import optionStyles from "../robot/options/options.module.css";
import styles from "./about/About.module.css";
import { MarkdownSections } from "./help/MarkdownSections";

const VersionTile = (): React.ReactElement => {
    const {data: version, isPending} = useValetudoVersionQuery();

    let content: React.ReactNode;
    if (isPending) {
        content = <Skeleton height={64}/>;
    } else if (version === undefined) {
        content = <p className={optionStyles.error}>No valetudo information</p>;
    } else {
        content = <KeyValueList items={[{label: "Release", value: version.release}, {label: "Commit", value: version.commit}]}/>;
    }

    return <OptionGroup title="Version" busy={isPending}>{content}</OptionGroup>;
};

const AboutPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    return (
        <div className={optionStyles.page}>
            <PageHeader title="About Valetudo" back/>
            <div ref={gridRef} className={optionStyles.grid}>
                <div className={styles.intro}>
                    <div className={styles.logoTile}>
                        <img src={logoUrl} alt="Valetudo" className={styles.logo}/>
                    </div>
                    <InfoBox variant="info">
                        This is an unofficial fork of Valetudo. It is not affiliated with or endorsed by the Valetudo project. Please do not ask the upstream project for support with this fork.
                    </InfoBox>
                </div>
                <VersionTile/>
                <MarkdownSections markdown={AboutText}/>
            </div>
        </div>
    );
};

export default AboutPage;
