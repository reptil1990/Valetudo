import { Capability } from "@api/types";
import React from "react";
import { Link } from "react-router-dom";
import { CapsuleButton, Icon, SelectSheet, SelectSheetOption, SettingRow, Switch } from "../../components";
import { ToggleSettingMutation, useToggleSetting } from "../useToggleSetting";
import styles from "./options.module.css";

export type Supported = (capability: Capability) => boolean;

type Description = string | ((supported: Supported) => string);

const describe = (description: Description, supported: Supported): string => {
    return typeof description === "string" ? description : description(supported);
};

interface QueryState<T> {
    data?: T;
    isPending: boolean;
    isError: boolean;
}

export interface ToggleSpec {
    label: string;
    description: Description;
    useQuery: () => QueryState<{ enabled: boolean }>;
    useMutation: () => ToggleSettingMutation;
}

export interface SelectSpec<T extends string, P> {
    label: string;
    description: string | ((properties: P | undefined, labelOf: (value: T) => string) => string);
    useProperties: () => QueryState<P>;
    supportedValues: (properties: P) => T[];
    /** Values missing here sort last, as on the classic page */
    order: Partial<Record<T, number>>;
    labels: Record<T, string>;
    useValue: () => QueryState<T>;
    useMutation: () => { mutate: (value: T) => void, isPending: boolean, variables?: T };
}

export interface TriggerSpec {
    label: string;
    description: string;
    buttonLabel: string;
    useMutation: () => { mutate: () => void, isPending: boolean };
}

export interface LinkSpec {
    label: string;
    description: Description;
    to: string;
}

const ErrorText = (): React.ReactElement => {
    return <span className={styles.error}>Error</span>;
};

const LoadingButton = (): React.ReactElement => {
    return <CapsuleButton loading aria-label="Loading" onClick={() => undefined}/>;
};

export const ToggleRow = ({spec, supported}: { spec: ToggleSpec, supported: Supported }): React.ReactElement => {
    const query = spec.useQuery();
    const toggle = useToggleSetting(query, spec.useMutation());

    return (
        <SettingRow
            label={spec.label}
            description={describe(spec.description, supported)}
            disabled={query.isError}
            control={query.isError ? <ErrorText/> : <Switch label={spec.label} hideLabel {...toggle}/>}
        />
    );
};

export const SelectRow = <T extends string, P>({spec}: { spec: SelectSpec<T, P> }): React.ReactElement => {
    const properties = spec.useProperties();
    const value = spec.useValue();
    const mutation = spec.useMutation();
    const [open, setOpen] = React.useState(false);

    const labelOf = React.useCallback((option: T): string => spec.labels[option] ?? option, [spec]);

    const options = React.useMemo((): SelectSheetOption<T>[] => {
        if (properties.data === undefined) {
            return [];
        }

        const rank = (option: T): number => spec.order[option] ?? 10;

        return [...spec.supportedValues(properties.data)]
            .sort((a, b) => rank(a) - rank(b))
            .map(option => ({value: option, label: labelOf(option)}));
    }, [properties.data, spec, labelOf]);

    const description = typeof spec.description === "string" ? spec.description : spec.description(properties.data, labelOf);

    // While sending, the requested value is shown; afterwards the robot's, which is the old one if the request failed
    const sending = mutation.isPending && mutation.variables !== undefined;
    const current = sending ? mutation.variables : value.data;

    let control: React.ReactNode;
    if (properties.isError || value.isError) {
        control = <ErrorText/>;
    } else if (properties.isPending || value.isPending) {
        control = <LoadingButton/>;
    } else {
        control = (
            <>
                <CapsuleButton aria-haspopup="dialog" loading={mutation.isPending} onClick={() => setOpen(true)}>
                    {current !== undefined ? labelOf(current) : "Select"}
                </CapsuleButton>
                <SelectSheet
                    open={open}
                    onClose={() => setOpen(false)}
                    title={spec.label}
                    options={options}
                    value={current}
                    onSelect={option => mutation.mutate(option)}
                />
            </>
        );
    }

    return <SettingRow label={spec.label} description={description} disabled={properties.isError || value.isError} control={control}/>;
};

export const TriggerRow = ({spec}: { spec: TriggerSpec }): React.ReactElement => {
    const {mutate, isPending} = spec.useMutation();

    return (
        <SettingRow
            label={spec.label}
            description={spec.description}
            control={<CapsuleButton loading={isPending} onClick={() => mutate()}>{spec.buttonLabel}</CapsuleButton>}
        />
    );
};

export const LinkRow = ({spec, supported}: { spec: LinkSpec, supported: Supported }): React.ReactElement => {
    const labelId = React.useId();
    const descriptionId = React.useId();
    const description = describe(spec.description, supported);

    return (
        <Link
            to={spec.to}
            className={styles.linkRow}
            aria-labelledby={labelId}
            aria-describedby={description !== "" ? descriptionId : undefined}
        >
            <span className={styles.linkText}>
                <span id={labelId} className={styles.linkLabel}>{spec.label}</span>
                {description !== "" && <span id={descriptionId} className={styles.muted}>{description}</span>}
            </span>
            <Icon name="back" size={18} className={styles.chevron}/>
        </Link>
    );
};
