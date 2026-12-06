import { useSystemHostInfoQuery } from "@api/hooks";
import { CPUUsageType, SystemHostInfo } from "@api/types";
import { convertSecondsToHumans } from "@classic/utils";
import React from "react";
import { KeyValueList, Skeleton } from "../../components";
import { OptionGroup } from "../../robot/options/OptionGroup";
import { RatioBar, RatioBarPartition } from "./RatioBar";
import { RefreshButton } from "./RefreshButton";
import styles from "./System.module.css";

const TITLE = "System Host Information";

const mib = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(2)} MiB`;

const cpuTones: Partial<Record<CPUUsageType, RatioBarPartition["tone"]>> = {
    [CPUUsageType.USER]: "green",
    [CPUUsageType.NICE]: "teal",
    [CPUUsageType.SYS]: "red",
    [CPUUsageType.IRQ]: "purple",
};

const HostInfo = ({info}: { info: SystemHostInfo }): React.ReactElement => {
    const {mem} = info;
    const system = mem.total - mem.free - mem.valetudo_current;

    return (
        <>
            <KeyValueList
                items={[
                    {label: "Hostname", value: info.hostname},
                    {label: "Arch", value: info.arch},
                    {label: "Uptime", value: convertSecondsToHumans(info.uptime)},
                ]}
            />
            <div className={styles.bars}>
                <h3 className={styles.barTitle}>System Memory (RAM)</h3>
                <RatioBar
                    label="System Memory (RAM)"
                    total={mem.total}
                    partitions={[
                        {label: "System", value: system, valueLabel: mib(system), tone: "green"},
                        {label: "Valetudo", value: mem.valetudo_current, valueLabel: mib(mem.valetudo_current), tone: "red"},
                        {label: "Valetudo (Max)", value: mem.valetudo_max - mem.valetudo_current, valueLabel: mib(mem.valetudo_max), tone: "teal"},
                    ]}
                    rest={{label: "Free", valueLabel: mib(mem.free)}}
                />
            </div>
            <div className={styles.bars}>
                <h3 className={styles.barTitle}>CPU Usage</h3>
                {info.cpus.map((cpu, index) => (
                    <RatioBar
                        key={index}
                        label={`CPU ${index + 1}`}
                        total={100}
                        partitions={Object.entries(cpu.usage)
                            .filter(([type]) => type !== CPUUsageType.IDLE)
                            .map(([type, value]) => ({
                                label: type,
                                value: value,
                                valueLabel: `${value} %`,
                                tone: cpuTones[type as CPUUsageType] ?? "green",
                            }))}
                        rest={{label: "idle", valueLabel: `${cpu.usage.idle} %`}}
                        hideLegend={index !== info.cpus.length - 1}
                        legendValues={false}
                    />
                ))}
            </div>
        </>
    );
};

export const HostInfoTile = (): React.ReactElement => {
    const {data, isPending, isFetching, refetch} = useSystemHostInfoQuery();

    let content: React.ReactNode;
    if (isPending) {
        content = <Skeleton height={192}/>;
    } else if (data === undefined) {
        content = <p className={styles.muted}>No system host information</p>;
    } else {
        content = <HostInfo info={data}/>;
    }

    return (
        <OptionGroup title={TITLE} busy={isPending} actions={<RefreshButton title={TITLE} loading={isFetching} refetch={refetch}/>}>
            {content}
        </OptionGroup>
    );
};
