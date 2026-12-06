import React from "react";
import {
    CapsuleButton,
    Chip,
    ConfirmSheet,
    Icon,
    iconNames,
    InfoBox,
    KeyValueList,
    Markdown,
    PageHeader,
    PasswordField,
    SegmentedControl,
    SelectSheet,
    SettingRow,
    Sheet,
    Skeleton,
    Slider,
    Stepper,
    Switch,
    TextField,
    Tile,
    Toast,
} from "../components";
import { ThemeMode, useTheme } from "../shell/ThemeProvider";
import styles from "./ComponentGallery.module.css";

const themeOptions: { value: ThemeMode, label: string }[] = [
    {value: "dark", label: "Dark"},
    {value: "light", label: "Light"},
];

type Suction = "low" | "medium" | "high" | "max";

const suctionOptions: { value: Suction, label: string, description?: string }[] = [
    {value: "low", label: "Quiet", description: "For daily cleaning at night"},
    {value: "medium", label: "Standard"},
    {value: "high", label: "Strong", description: "Better on carpets"},
    {value: "max", label: "Turbo"},
];

const fanOptions: { value: string, label: string }[] = [
    {value: "low", label: "Quiet"},
    {value: "medium", label: "Standard"},
    {value: "high", label: "Strong"},
    {value: "max", label: "Turbo"},
];

const sampleMarkdown = `### 2026.12.0

Highlights of this release:

- **Faster** map rendering
- ~~Legacy~~ settings removed, see the [docs](https://valetudo.cloud)

| Robot | Status |
| --- | --- |
| Dreame L10s Ultra | Supported |

Made with <a href="https://github.com/Hypfer/Valetudo">raw HTML</a> too.<br/>Inline \`code\` works.
`;

const noop = (): void => {
    /* gallery buttons without behaviour */
};

const Section = ({title, children}: { title: string, children: React.ReactNode }): React.ReactElement => {
    return (
        <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{title}</h2>
            {children}
        </section>
    );
};

const MapPreview = (): React.ReactElement => {
    return (
        <svg className={styles.map} viewBox="0 0 220 86" preserveAspectRatio="none" aria-hidden="true">
            <rect width="74" height="86" rx="6" fill="#2a6bc0"/>
            <rect x="77" width="62" height="40" rx="6" fill="#1f8a68"/>
            <rect x="77" y="43" width="62" height="43" rx="6" fill="#6a49c9"/>
            <rect x="142" width="78" height="86" rx="6" fill="#b3701c"/>
            <circle cx="40" cy="30" r="6" fill="#3aa0ff" stroke="#fff" strokeWidth="2"/>
        </svg>
    );
};

const ComponentGallery = (): React.ReactElement => {
    const {mode, setSetting} = useTheme();
    const [fan, setFan] = React.useState("high");
    const [carpetBoost, setCarpetBoost] = React.useState(true);
    const [keyLock, setKeyLock] = React.useState(false);
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const [tileClicks, setTileClicks] = React.useState(0);
    const [toastVisible, setToastVisible] = React.useState(true);
    const [suction, setSuction] = React.useState<Suction>("high");
    const [suctionSheetOpen, setSuctionSheetOpen] = React.useState(false);
    const [iterations, setIterations] = React.useState(1);
    const [volume, setVolume] = React.useState(60);
    const [committedVolume, setCommittedVolume] = React.useState(60);
    const [robotName, setRobotName] = React.useState("Robot");
    const [port, setPort] = React.useState("1883");
    const [password, setPassword] = React.useState("hunter2");
    const [confirmOpen, setConfirmOpen] = React.useState(false);
    const [resets, setResets] = React.useState(0);
    const portError = /^\d+$/.test(port) && Number(port) <= 65535 ? undefined : "Must be a number up to 65535";

    return (
        <main className={styles.page}>
            <header className={styles.header}>
                <div>
                    <h1 className={styles.heading}>Components</h1>
                    <p className={styles.subtitle}>Glass design tokens and building blocks</p>
                </div>
                <SegmentedControl
                    aria-label="Theme"
                    className={styles.themeSwitch}
                    options={themeOptions}
                    value={mode}
                    onChange={setSetting}
                />
            </header>

            <Section title="Dashboard preview">
                <div className={styles.dashboard}>
                    <Tile span={2} title="Running">
                        <p className={styles.value}>Living room · 78 %</p>
                        <div className={styles.actions}>
                            <CapsuleButton variant="primary" icon="pause" onClick={noop}>Pause</CapsuleButton>
                            <CapsuleButton icon="stop" onClick={noop}>Stop</CapsuleButton>
                            <CapsuleButton icon="dock" onClick={noop}>Dock</CapsuleButton>
                        </div>
                    </Tile>
                    <Tile icon="mode" title="Mode" onClick={noop}>
                        <span className={styles.value}>Vacuum + Mop</span>
                    </Tile>
                    <Tile icon="fan" title="Fan speed" onClick={() => setSheetOpen(true)}>
                        <span className={styles.value}>{fanOptions.find(o => o.value === fan)?.label}</span>
                    </Tile>
                    <Tile span={2} title="Map">
                        <MapPreview/>
                    </Tile>
                    <Tile icon="dock" title="Dock">
                        <span className={styles.value}>All good</span>
                    </Tile>
                    <Tile icon="timer" title="Next timer">
                        <span className={styles.value}>Mon 09:00</span>
                    </Tile>
                </div>
            </Section>

            <Section title="Tile states">
                <div className={styles.grid}>
                    <Tile title="Ready">
                        <span className={styles.value}>Plain content</span>
                    </Tile>
                    <Tile icon="water" title="Clickable" onClick={() => setTileClicks(c => c + 1)}>
                        <span className={styles.value}>Clicked {tileClicks}×</span>
                    </Tile>
                    <Tile icon="battery" title="Loading" state="loading"/>
                    <Tile icon="map" title="Error" state="error" onRetry={noop}/>
                    <Tile span={2} title="Span 2 with a very long title that has to wrap on narrow phones">
                        <span className={styles.value}>Robot reported: the main brush is jammed, please remove obstacles and clean it</span>
                    </Tile>
                </div>
            </Section>

            <Section title="Capsule buttons">
                <div className={styles.row}>
                    <CapsuleButton variant="primary" icon="play" onClick={noop}>Start</CapsuleButton>
                    <CapsuleButton variant="primary" size="lg" onClick={noop}>Clean 2 rooms</CapsuleButton>
                    <CapsuleButton icon="dock" onClick={noop}>Dock</CapsuleButton>
                    <CapsuleButton size="lg" icon="expand" onClick={noop}>Open map</CapsuleButton>
                    <CapsuleButton variant="primary" loading onClick={noop}>Pause</CapsuleButton>
                    <CapsuleButton loading onClick={noop}>Stop</CapsuleButton>
                    <CapsuleButton variant="primary" disabled onClick={noop}>Disabled</CapsuleButton>
                    <CapsuleButton disabled icon="stop" onClick={noop}>Disabled</CapsuleButton>
                    <CapsuleButton icon="retry" aria-label="Retry" onClick={noop}/>
                </div>
            </Section>

            <Section title="Segmented control">
                <div className={styles.stack}>
                    <SegmentedControl aria-label="Fan speed" options={fanOptions} value={fan} onChange={setFan}/>
                    <SegmentedControl aria-label="Fan speed (disabled)" options={fanOptions} value={fan} onChange={setFan} disabled/>
                </div>
            </Section>

            <Section title="Switch">
                <div className={styles.panel}>
                    <Switch label="Carpet boost" checked={carpetBoost} onChange={setCarpetBoost}/>
                    <Switch label="Key lock" checked={keyLock} onChange={setKeyLock}/>
                    <Switch label="Disabled (on)" checked disabled onChange={noop}/>
                    <Switch label="Disabled (off)" checked={false} disabled onChange={noop}/>
                </div>
            </Section>

            <Section title="Page header">
                <div className={styles.stack}>
                    <PageHeader title="Quirks" subtitle="Firmware-specific settings" back/>
                    <PageHeader
                        title="Robot options with a long title that wraps on phones"
                        actions={<CapsuleButton icon="retry" onClick={noop}>Refresh</CapsuleButton>}
                    />
                </div>
            </Section>

            <Section title="Setting rows">
                <div className={styles.settingsGrid}>
                    <Tile title="Cleaning">
                        <SettingRow
                            label="Carpet boost"
                            description="Raises the suction on carpets"
                            control={<Switch label="Carpet boost" hideLabel checked={carpetBoost} onChange={setCarpetBoost}/>}
                        />
                        <SettingRow
                            label="Suction"
                            control={
                                <CapsuleButton onClick={() => setSuctionSheetOpen(true)}>
                                    {suctionOptions.find(option => option.value === suction)?.label}
                                </CapsuleButton>
                            }
                        />
                        <SettingRow
                            label="Iterations"
                            description="How often each room is cleaned"
                            control={<Stepper value={iterations} min={1} max={3} onChange={setIterations} format={value => `${value}×`}/>}
                        />
                        <SettingRow
                            label="Key lock"
                            description="Not supported by this robot"
                            disabled
                            control={<Switch label="Key lock" hideLabel checked={false} disabled onChange={noop}/>}
                        />
                    </Tile>
                    <Tile title="Speaker">
                        <div className={styles.stack}>
                            <Slider
                                label="Volume"
                                min={0}
                                max={100}
                                value={volume}
                                onChange={setVolume}
                                onCommit={setCommittedVolume}
                            />
                            <p className={styles.note}>Committed: {committedVolume}</p>
                            <Slider label="Disabled" min={0} max={100} value={30} disabled onChange={noop} onCommit={noop}/>
                        </div>
                    </Tile>
                    <Tile title="Text fields">
                        <div className={styles.stack}>
                            <TextField label="Robot name" value={robotName} onChange={setRobotName}/>
                            <TextField label="Port" type="number" value={port} onChange={setPort} error={portError}/>
                            <TextField label="Disabled" value="Read only" onChange={noop} disabled/>
                            <PasswordField
                                label="Password"
                                value={password}
                                onChange={setPassword}
                                error={password === "" ? "A password is required" : undefined}
                            />
                            <PasswordField label="Password (disabled)" value="secret" onChange={noop} disabled/>
                        </div>
                    </Tile>
                    <Tile title="Key-value list">
                        <KeyValueList
                            items={[
                                {label: "Valetudo", value: "2026.12.0"},
                                {label: "Commit", value: "54433018"},
                                {label: "Uptime", value: "3 days, 4 hours"},
                                {label: "A label that is long enough to wrap", value: "and a value that wraps as well on narrow phones"},
                            ]}
                        />
                    </Tile>
                    <Tile title="Confirmation">
                        <p className={styles.note}>Resets: {resets}</p>
                        <div className={styles.row}>
                            <CapsuleButton onClick={() => setConfirmOpen(true)}>Reset main brush</CapsuleButton>
                        </div>
                    </Tile>
                </div>
                <SelectSheet
                    open={suctionSheetOpen}
                    onClose={() => setSuctionSheetOpen(false)}
                    title="Suction"
                    options={suctionOptions}
                    value={suction}
                    onSelect={setSuction}
                />
                <ConfirmSheet
                    open={confirmOpen}
                    title="Reset main brush?"
                    body="The remaining time starts over. Only do this after replacing the brush."
                    confirmLabel="Reset"
                    destructive
                    onConfirm={() => {
                        setResets(count => count + 1);
                        setConfirmOpen(false);
                    }}
                    onCancel={() => setConfirmOpen(false)}
                />
            </Section>

            <Section title="Info boxes">
                <div className={styles.settingsGrid}>
                    <InfoBox variant="info">Changes are applied after a restart of Valetudo.</InfoBox>
                    <InfoBox variant="warning" title="Careful">
                        Enabling authentication without remembering the password locks you out of this UI.
                    </InfoBox>
                    <InfoBox variant="error" title="Update failed">The robot must be docked to apply an update.</InfoBox>
                </div>
            </Section>

            <Section title="Markdown">
                <Tile>
                    <Markdown>{sampleMarkdown}</Markdown>
                </Tile>
            </Section>

            <Section title="Chips">
                <div className={styles.row}>
                    {fanOptions.map(option => (
                        <Chip key={option.value} selected={option.value === fan} onClick={() => setFan(option.value)}>
                            {option.label}
                        </Chip>
                    ))}
                    <Chip disabled onClick={noop}>Disabled</Chip>
                </div>
                <div className={styles.row}>
                    <Chip>Static</Chip>
                    <Chip selected>Static selected</Chip>
                    <Chip disabled>Static disabled</Chip>
                </div>
            </Section>

            <Section title="Skeleton">
                <div className={styles.panel}>
                    <Skeleton height={24}/>
                    <Skeleton height={80}/>
                </div>
            </Section>

            <Section title="Sheet">
                <div className={styles.row}>
                    <CapsuleButton icon="fan" onClick={() => setSheetOpen(true)}>Choose fan speed</CapsuleButton>
                </div>
                <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Fan speed">
                    <div className={styles.row}>
                        {fanOptions.map(option => (
                            <Chip
                                key={option.value}
                                selected={option.value === fan}
                                onClick={() => {
                                    setFan(option.value);
                                    setSheetOpen(false);
                                }}
                            >
                                {option.label}
                            </Chip>
                        ))}
                    </div>
                </Sheet>
            </Section>

            <Section title="Toast">
                <div className={styles.stack}>
                    <Toast variant="default" message="Settings saved"/>
                    <Toast variant="success" message="Cleaning started"/>
                    <Toast variant="info" message="A new map is available"/>
                    <Toast variant="error" message="Failed to send command: robot is not reachable"/>
                    {toastVisible ? (
                        <Toast variant="info" message="Dismissible toast" onClose={() => setToastVisible(false)}/>
                    ) : (
                        <div className={styles.row}>
                            <CapsuleButton onClick={() => setToastVisible(true)}>Show dismissible toast</CapsuleButton>
                        </div>
                    )}
                </div>
            </Section>

            <Section title="Icons">
                <ul className={styles.icons}>
                    {iconNames.map(name => (
                        <li key={name} className={styles.iconCell}>
                            <Icon name={name} size={24}/>
                            <span>{name}</span>
                        </li>
                    ))}
                </ul>
            </Section>
        </main>
    );
};

export default ComponentGallery;
