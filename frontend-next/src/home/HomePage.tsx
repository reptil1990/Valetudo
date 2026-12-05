import { Capability } from "@api/types";
import React from "react";
import { useCapabilitiesSupported } from "../shell/CapabilitiesProvider";
import { useIsDesktop } from "../shell/useIsDesktop";
import styles from "./dashboard.module.css";
import { DockTile, useDockTileVisible } from "./DockTile";
import { MapTile } from "./MapTile";
import { PresetCapability, PresetTile } from "./PresetTile";
import { StatusTile } from "./StatusTile";
import { TimerTile } from "./TimerTile";

interface PhoneTile {
    key: string;
    span: 1 | 2;
    render: (span: 1 | 2) => React.ReactElement;
}

// A half-width tile left alone in its row is widened, so the two-column grid has no gaps
const fillRows = (tiles: PhoneTile[]): PhoneTile[] => {
    const result = tiles.slice();
    let runLength = 0;

    result.forEach((tile, index) => {
        if (tile.span === 1) {
            runLength++;
        }
        const runEnds = tile.span === 1 && (index === result.length - 1 || result[index + 1].span === 2);
        if (runEnds && runLength % 2 === 1) {
            result[index] = {...tile, span: 2};
        }
        if (tile.span === 2 || runEnds) {
            runLength = 0;
        }
    });

    return result;
};

const HomePage = (): React.ReactElement => {
    const isDesktop = useIsDesktop();
    const [operationMode, fanSpeed, waterUsage] = useCapabilitiesSupported(
        Capability.OperationModeControl,
        Capability.FanSpeedControl,
        Capability.WaterUsageControl
    );
    const dockVisible = useDockTileVisible();

    const presetCapabilities: PresetCapability[] = [];
    if (operationMode) {
        presetCapabilities.push(Capability.OperationModeControl);
    }
    if (fanSpeed) {
        presetCapabilities.push(Capability.FanSpeedControl);
    }
    if (waterUsage) {
        presetCapabilities.push(Capability.WaterUsageControl);
    }

    if (isDesktop) {
        return (
            <div className={styles.desktop}>
                <MapTile desktop/>
                <div className={styles.desktopTiles} data-testid="dashboard-grid">
                    <StatusTile className={styles.fullRow}/>
                    {presetCapabilities.map(capability => (
                        <PresetTile key={capability} capability={capability}/>
                    ))}
                    {dockVisible && <DockTile/>}
                    <TimerTile/>
                </div>
            </div>
        );
    }

    const tiles: PhoneTile[] = [
        {key: "status", span: 2, render: span => <StatusTile span={span}/>},
        ...presetCapabilities.map((capability): PhoneTile => {
            return {key: capability, span: 1, render: span => <PresetTile capability={capability} span={span}/>};
        }),
        {key: "map", span: 2, render: () => <MapTile/>},
    ];
    if (dockVisible) {
        tiles.push({key: "dock", span: 1, render: span => <DockTile span={span}/>});
    }
    tiles.push({key: "timer", span: 1, render: span => <TimerTile span={span}/>});

    return (
        <div className={styles.grid} data-testid="dashboard-grid">
            {fillRows(tiles).map(tile => (
                <React.Fragment key={tile.key}>{tile.render(tile.span)}</React.Fragment>
            ))}
        </div>
    );
};

export default HomePage;
