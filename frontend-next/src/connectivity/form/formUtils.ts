export const REQUIRED = "This field is required";
export const PORT_RANGE = "Enter a port between 1 and 65535";

export const isPort = (value: number): boolean => {
    return Number.isInteger(value) && value >= 1 && value <= 65535;
};

export const numberToInput = (value: number): string => {
    return Number.isFinite(value) ? String(value) : "";
};

export const deepEqual = (a: unknown, b: unknown): boolean => {
    if (Object.is(a, b)) {
        return true;
    }
    if (typeof a !== "object" || typeof b !== "object" || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) {
        return false;
    }

    const aRecord = a as Record<string, unknown>;
    const bRecord = b as Record<string, unknown>;
    const keys = Object.keys(aRecord);

    return keys.length === Object.keys(bRecord).length && keys.every(key => {
        return Object.prototype.hasOwnProperty.call(bRecord, key) && deepEqual(aRecord[key], bRecord[key]);
    });
};

export const setIn = <T>(target: T, path: readonly string[], value: unknown): T => {
    if (path.length === 0) {
        return value as T;
    }

    const [key, ...rest] = path;
    const record = target as unknown as Record<string, unknown>;

    return {...record, [key]: setIn(record[key], rest, value)} as T;
};
