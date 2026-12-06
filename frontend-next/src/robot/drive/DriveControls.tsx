import React from "react";
import { SegmentedControl, SegmentedControlOption } from "../../components";
import { DPad } from "./DPad";
import styles from "./Drive.module.css";
import { GyroInput } from "./GyroInput";
import { Joystick } from "./Joystick";
import { KeyboardInput } from "./KeyboardInput";
import { MovementSender, useMovementSampler } from "./useMovementSampler";

export type InputMode = "joystick" | "dpad" | "keyboard" | "gyro";

const MODES: SegmentedControlOption<InputMode>[] = [
    {value: "joystick", label: "Joystick"},
    {value: "dpad", label: "D-Pad"},
    {value: "keyboard", label: "Keyboard"},
    {value: "gyro", label: "Gyro"},
];

export interface DriveControlsProps {
    enabled: boolean;
    highResolution: boolean;
    initialMode: InputMode;
    send: MovementSender;
}

export const DriveControls = ({enabled, highResolution, initialMode, send}: DriveControlsProps): React.ReactElement => {
    const [mode, setMode] = React.useState<InputMode>(initialMode);
    const {vector, setVector, stop} = useMovementSampler(send, enabled);

    const inputProps = {enabled: enabled, vector: vector, onMove: setVector, onStop: stop};

    let input: React.ReactElement;
    switch (mode) {
        case "joystick":
            input = <Joystick {...inputProps}/>;
            break;
        case "dpad":
            input = <DPad {...inputProps}/>;
            break;
        case "keyboard":
            input = <KeyboardInput {...inputProps} highResolution={highResolution}/>;
            break;
        case "gyro":
            input = <GyroInput {...inputProps}/>;
            break;
    }

    return (
        <>
            <SegmentedControl
                aria-label="Input mode"
                options={MODES}
                value={mode}
                className={styles.modes}
                onChange={next => {
                    stop();
                    setMode(next);
                }}
            />
            <div className={styles.input}>{input}</div>
        </>
    );
};
