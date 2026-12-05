import React from "react";
import {
    CapsuleButton,
    Chip,
    Icon,
    iconNames,
    SegmentedControl,
    Sheet,
    Skeleton,
    Switch,
    Tile,
    Toast,
} from "../components";
import styles from "./ComponentGallery.module.css";

type Theme = "dark" | "light";

const themeOptions: { value: Theme, label: string }[] = [
    {value: "dark", label: "Dark"},
    {value: "light", label: "Light"},
];

const fanOptions: { value: string, label: string }[] = [
    {value: "low", label: "Quiet"},
    {value: "medium", label: "Standard"},
    {value: "high", label: "Strong"},
    {value: "max", label: "Turbo"},
];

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
    const [theme, setTheme] = React.useState<Theme>(() => {
        return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    });
    const [fan, setFan] = React.useState("high");
    const [carpetBoost, setCarpetBoost] = React.useState(true);
    const [keyLock, setKeyLock] = React.useState(false);
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const [tileClicks, setTileClicks] = React.useState(0);
    const [toastVisible, setToastVisible] = React.useState(true);

    const changeTheme = (value: Theme): void => {
        document.documentElement.setAttribute("data-theme", value);
        setTheme(value);
    };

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
                    value={theme}
                    onChange={changeTheme}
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
