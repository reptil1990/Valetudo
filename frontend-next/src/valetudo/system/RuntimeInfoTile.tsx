import { useSystemRuntimeInfoQuery } from "@api/hooks";
import { SystemRuntimeInfo } from "@api/types";
import { convertSecondsToHumans } from "@classic/utils";
import React from "react";
import { CapsuleButton, KeyValueList, Sheet, Skeleton } from "../../components";
import { OptionGroup } from "../../robot/options/OptionGroup";
import { RefreshButton } from "./RefreshButton";
import styles from "./System.module.css";

const TITLE = "Runtime Information";

const Table = ({headers, rows}: { headers: [string, string], rows: Array<[string, string]> }): React.ReactElement => {
    return (
        <div className={styles.tableWrap}>
            <table className={styles.table}>
                <thead>
                    <tr>
                        <th scope="col">{headers[0]}</th>
                        <th scope="col">{headers[1]}</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(([key, value]) => (
                        <tr key={key}>
                            <th scope="row">{key}</th>
                            <td>{value}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

const RuntimeInfo = ({info}: { info: SystemRuntimeInfo }): React.ReactElement => {
    const [sheet, setSheet] = React.useState<"node" | "env" | undefined>(undefined);
    const close = (): void => setSheet(undefined);

    return (
        <>
            <KeyValueList
                items={[
                    {label: "Valetudo uptime", value: convertSecondsToHumans(info.uptime)},
                    {label: "UID", value: String(info.uid)},
                    {label: "GID", value: String(info.gid)},
                    {label: "PID", value: String(info.pid)},
                    {label: "Reincarnation", value: info.phoenix.canReincarnate ? "Possible" : "Impossible"},
                    {label: "Generation", value: String(info.phoenix.generation)},
                    {label: "argv", value: info.argv.join(" ")},
                ]}
            />
            <div className={styles.actions}>
                <CapsuleButton aria-haspopup="dialog" onClick={() => setSheet("node")}>Node</CapsuleButton>
                <CapsuleButton aria-haspopup="dialog" onClick={() => setSheet("env")}>Environment</CapsuleButton>
            </div>

            <Sheet open={sheet === "node"} onClose={close} title="Node information">
                <div className={styles.sheetBody}>
                    <KeyValueList
                        items={[
                            {label: "execPath", value: info.execPath},
                            {label: "execArgv", value: info.execArgv.join(" ")},
                        ]}
                    />
                    <Table headers={["Dependency", "Version"]} rows={Object.entries(info.versions)}/>
                </div>
            </Sheet>
            <Sheet open={sheet === "env"} onClose={close} title="Environment">
                <Table
                    headers={["Key", "Value"]}
                    rows={Object.keys(info.env).sort().map(key => [key, info.env[key]])}
                />
            </Sheet>
        </>
    );
};

export const RuntimeInfoTile = (): React.ReactElement => {
    const {data, isPending, isFetching, refetch} = useSystemRuntimeInfoQuery();

    let content: React.ReactNode;
    if (isPending) {
        content = <Skeleton height={96}/>;
    } else if (data === undefined) {
        content = <p className={styles.error}>No runtime information</p>;
    } else {
        content = <RuntimeInfo info={data}/>;
    }

    return (
        <OptionGroup title={TITLE} busy={isPending} actions={<RefreshButton title={TITLE} loading={isFetching} refetch={refetch}/>}>
            {content}
        </OptionGroup>
    );
};
