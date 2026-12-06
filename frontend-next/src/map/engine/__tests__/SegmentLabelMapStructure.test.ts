import { describe, expect, it } from "vitest";
import type { Canvas2DContextTrackingWrapper } from "@classic/map/utils/Canvas2DContextTrackingWrapper";
import SegmentLabelMapStructure, { formatArea, PILL } from "../SegmentLabelMapStructure";

interface Call {
    text: string;
    x: number;
    font: string;
    fillStyle: string;
}

// Records text and fills; text is 0.5 × font size wide per character
const createContext = () => {
    const texts: Call[] = [];
    const fills: string[] = [];
    const state = {font: "10px sans-serif", fillStyle: "#000000"};
    const fontSize = (): number => parseFloat(/(\d+(\.\d+)?)px/.exec(state.font)![1]);
    const ctx = {
        get font() {
            return state.font;
        },
        set font(value: string) {
            state.font = value;
        },
        get fillStyle() {
            return state.fillStyle;
        },
        set fillStyle(value: string) {
            state.fillStyle = value;
        },
        strokeStyle: "",
        lineWidth: 1,
        shadowColor: "",
        shadowBlur: 0,
        shadowOffsetY: 0,
        textAlign: "left",
        textBaseline: "alphabetic",
        save: () => undefined,
        restore: () => undefined,
        beginPath: () => undefined,
        moveTo: () => undefined,
        arcTo: () => undefined,
        arc: () => undefined,
        closePath: () => undefined,
        stroke: () => undefined,
        fill: () => {
            fills.push(state.fillStyle);
        },
        measureText: (text: string) => ({width: text.length * fontSize() * 0.5}),
        fillText: (text: string, x: number) => {
            texts.push({text: text, x: x, font: state.font, fillStyle: state.fillStyle});
        },
    };
    const wrapper = {getContext: () => ctx} as unknown as Canvas2DContextTrackingWrapper;

    return {wrapper: wrapper, texts: texts, fills: fills};
};

const identity = {a: 1, b: 0, c: 0, d: 1, e: 0, f: 0};

const label = (name: string | undefined, area = 123456): SegmentLabelMapStructure => {
    return new SegmentLabelMapStructure(100, 100, "16", false, false, area, name, undefined);
};

describe("Glass segment label", () => {
    it("shows the room's name and its area in m² with one decimal", () => {
        const {wrapper, texts, fills} = createContext();

        label("Kitchen").draw(wrapper, identity);

        expect(texts.map(t => t.text)).toEqual(["Kitchen", "12.3 m²"]);
        expect(texts[0].font).toMatch(/^600 14px/);
        expect(texts[1].x).toBeGreaterThan(texts[0].x);
        expect(fills[0]).toBe(PILL.fill);
    });

    it("formats the area the same way in every locale and leaves out a missing one", () => {
        expect(formatArea(59100)).toBe("5.9 m²");
        expect(formatArea(0)).toBeUndefined();
        expect(formatArea(NaN)).toBeUndefined();

        const {wrapper, texts} = createContext();
        label("Hall", 0).draw(wrapper, identity);
        expect(texts.map(t => t.text)).toEqual(["Hall"]);
    });

    it("names a room without a name after its id", () => {
        const {wrapper, texts} = createContext();

        label(undefined).draw(wrapper, identity);

        expect(texts[0].text).toBe("Room 16");
    });

    it("cuts long names off with an ellipsis at the maximum width", () => {
        const {wrapper, texts} = createContext();
        const longName = "A very long room name that keeps going and going";

        label(longName).draw(wrapper, identity);

        expect(texts[0].text.endsWith("…")).toBe(true);
        expect(longName.startsWith(texts[0].text.slice(0, -1))).toBe(true);
        expect(texts[0].text.length * 14 * 0.5).toBeLessThanOrEqual(PILL.maxNameWidth);
    });

    it("fills a selected pill with the accent colour and puts the order number in front of the name", () => {
        const {wrapper, texts, fills} = createContext();
        const selected = label("Kitchen");
        selected.selected = true;
        selected.topLabel = "2";
        selected.accent = "#0a6cf5";

        selected.draw(wrapper, identity);

        expect(fills[0]).toBe("#0a6cf5");
        expect(texts.map(t => t.text)).toEqual(["2", "Kitchen", "12.3 m²"]);
        expect(texts[0].x).toBeLessThan(texts[1].x);
    });

    it("takes taps on the pill and around it up to 44 px, but not beyond", () => {
        const {wrapper} = createContext();
        const pill = label("Bath");
        pill.draw(wrapper, identity);

        expect(pill.tap({x: 100, y: 100}, identity).stopPropagation).toBe(true);
        expect(pill.tap({x: 100, y: 121}, identity).stopPropagation).toBe(true);
        expect(pill.tap({x: 100, y: 123}, identity).stopPropagation).toBe(false);
        expect(pill.tap({x: 160, y: 100}, identity).stopPropagation).toBe(false);
    });

    it("follows the map transform when tapped after a pan", () => {
        const {wrapper} = createContext();
        const pill = label("Bath");
        pill.draw(wrapper, identity);

        expect(pill.tap({x: 150, y: 100}, {...identity, e: 50}).stopPropagation).toBe(true);
    });

    it("takes no taps before it was drawn", () => {
        expect(label("Bath").tap({x: 100, y: 100}, identity).stopPropagation).toBe(false);
    });
});
