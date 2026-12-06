import { useRobotInformationQuery, useRobotPropertiesQuery, useValetudoInformationQuery, useValetudoVersionQuery } from "@api/hooks";
import React from "react";
import { KeyValueList, KeyValueListItem, PageHeader, Skeleton, useMasonryGrid } from "../components";
import { OptionGroup } from "../robot/options/OptionGroup";
import optionStyles from "../robot/options/options.module.css";
import { HostInfoTile } from "./system/HostInfoTile";
import { RuntimeInfoTile } from "./system/RuntimeInfoTile";
import styles from "./system/System.module.css";

const definedItems = (items: Array<{ label: string, value: string | undefined }>): KeyValueListItem[] => {
    return items.filter((item): item is KeyValueListItem & { value: string } => item.value !== undefined);
};

interface InfoTileProps {
    title: string;
    loading: boolean;
    empty: boolean;
    emptyText: string;
    items: KeyValueListItem[];
}

const InfoTile = ({title, loading, empty, emptyText, items}: InfoTileProps): React.ReactElement => {
    let content: React.ReactNode;
    if (loading) {
        content = <Skeleton height={64}/>;
    } else if (empty) {
        content = <p className={styles.error}>{emptyText}</p>;
    } else {
        content = <KeyValueList items={items}/>;
    }

    return <OptionGroup title={title} busy={loading}>{content}</OptionGroup>;
};

const SystemInformationPage = (): React.ReactElement => {
    const gridRef = useMasonryGrid<HTMLDivElement>();
    const {data: robotInformation, isPending: robotInformationPending} = useRobotInformationQuery();
    const {data: robotProperties, isPending: robotPropertiesPending} = useRobotPropertiesQuery();
    const {data: version, isPending: versionPending} = useValetudoVersionQuery();
    const {data: valetudoInformation, isPending: valetudoInformationPending} = useValetudoInformationQuery();

    return (
        <div className={optionStyles.page}>
            <PageHeader title="System information" back/>
            <div ref={gridRef} className={optionStyles.grid}>
                <InfoTile
                    title="Robot"
                    loading={robotInformationPending || robotPropertiesPending}
                    empty={robotInformation === undefined && robotProperties === undefined}
                    emptyText="No robot information"
                    items={definedItems([
                        {label: "Manufacturer", value: robotInformation?.manufacturer},
                        {label: "Model", value: robotInformation?.modelName},
                        {label: "Valetudo Implementation", value: robotInformation?.implementation},
                        {label: "Firmware Version", value: robotProperties?.firmwareVersion},
                    ])}
                />
                <InfoTile
                    title="Valetudo"
                    loading={versionPending || valetudoInformationPending}
                    empty={version === undefined && valetudoInformation === undefined}
                    emptyText="No valetudo information"
                    items={definedItems([
                        {label: "Release", value: version?.release},
                        {label: "Commit", value: version?.commit},
                        {label: "Embedded", value: valetudoInformation === undefined ? undefined : String(valetudoInformation.embedded)},
                        {label: "System ID", value: valetudoInformation?.systemId},
                    ])}
                />
                <HostInfoTile/>
                <RuntimeInfoTile/>
            </div>
        </div>
    );
};

export default SystemInformationPage;
