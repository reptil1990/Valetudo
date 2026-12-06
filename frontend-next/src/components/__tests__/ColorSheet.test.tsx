import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ColorSheet, describeColor, PRESET_COLORS } from "../ColorSheet";

describe("ColorSheet", () => {
    it("offers ten distinct presets", () => {
        expect(PRESET_COLORS).toHaveLength(10);
        expect(new Set(PRESET_COLORS.map(preset => preset.value)).size).toBe(10);
        for (const preset of PRESET_COLORS) {
            expect(preset.value).toMatch(/^#[0-9a-f]{6}$/);
        }
    });

    it("names presets, custom colours and automatic", () => {
        expect(describeColor("#FF7EB6")).toBe("Pink");
        expect(describeColor("#123456")).toBe("Custom colour #123456");
        expect(describeColor(undefined)).toBe("Automatic");
    });

    it("starts the free picker at the current colour", () => {
        render(<ColorSheet open onClose={vi.fn()} title="Colour of Kitchen" value="#123456" onChange={vi.fn()}/>);

        expect(screen.getByLabelText("Custom colour")).toHaveValue("#123456");
    });

    it("closes without a change on Escape", async () => {
        const onClose = vi.fn();
        const onChange = vi.fn();
        render(<ColorSheet open onClose={onClose} title="Colour of Kitchen" value={undefined} onChange={onChange}/>);

        fireEvent.change(screen.getByLabelText("Custom colour"), {target: {value: "#abcdef"}});
        await userEvent.keyboard("{Escape}");

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onChange).not.toHaveBeenCalled();
    });
});
