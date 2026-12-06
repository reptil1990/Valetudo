import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SettingRow } from "../SettingRow";

describe("SettingRow", () => {
    it("groups the control under the label and description", () => {
        render(<SettingRow label="Iterations" description="How often each room is cleaned" control={<button>Change</button>}/>);

        const group = screen.getByRole("group", {name: "Iterations"});
        expect(group).toHaveAccessibleDescription("How often each room is cleaned");
        expect(group).toContainElement(screen.getByRole("button", {name: "Change"}));
    });

    it("marks itself disabled", () => {
        render(<SettingRow label="Iterations" control={<button disabled>Change</button>} disabled/>);

        expect(screen.getByRole("group", {name: "Iterations"})).toHaveAttribute("aria-disabled", "true");
    });
});
