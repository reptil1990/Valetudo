import { describe, expect, it } from "vitest";
import { deepEqual, setIn } from "../formUtils";

describe("deepEqual", () => {
    it("compares nested objects and arrays by value", () => {
        expect(deepEqual({a: {b: [1, 2]}, c: "x"}, {a: {b: [1, 2]}, c: "x"})).toBe(true);
        expect(deepEqual({a: {b: [1, 2]}}, {a: {b: [2, 1]}})).toBe(false);
        expect(deepEqual({a: 1}, {a: 1, b: 2})).toBe(false);
        expect(deepEqual({a: NaN}, {a: NaN})).toBe(true);
        expect(deepEqual({a: NaN}, {a: 1})).toBe(false);
    });
});

describe("setIn", () => {
    it("returns a copy with the value at the path and shares nothing it changed", () => {
        const original = {a: {b: {c: 1}, d: 2}, e: 3};
        const next = setIn(original, ["a", "b", "c"], 5);

        expect(next).toEqual({a: {b: {c: 5}, d: 2}, e: 3});
        expect(original.a.b.c).toBe(1);
        expect(next.a).not.toBe(original.a);
    });
});
