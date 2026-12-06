import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "../Switch";

const ControlledSwitch = ({disabled}: {disabled?: boolean}): React.ReactElement => {
    const [checked, setChecked] = React.useState(false);

    return <Switch checked={checked} onChange={setChecked} label="Carpet boost" disabled={disabled}/>;
};

describe("Switch", () => {
    it("toggles on click", async () => {
        const user = userEvent.setup();
        render(<ControlledSwitch/>);

        const toggle = screen.getByRole("switch", {name: "Carpet boost"});
        expect(toggle).toHaveAttribute("aria-checked", "false");

        await user.click(toggle);
        expect(toggle).toHaveAttribute("aria-checked", "true");

        await user.click(toggle);
        expect(toggle).toHaveAttribute("aria-checked", "false");
    });

    it("toggles with Space", async () => {
        const user = userEvent.setup();
        render(<ControlledSwitch/>);

        const toggle = screen.getByRole("switch", {name: "Carpet boost"});
        await user.tab();
        expect(toggle).toHaveFocus();

        await user.keyboard(" ");
        expect(toggle).toHaveAttribute("aria-checked", "true");
    });

    it("keeps its accessible name when the label is hidden for a setting row", () => {
        render(<Switch checked={false} onChange={vi.fn()} label="Carpet boost" hideLabel/>);

        expect(screen.getByRole("switch", {name: "Carpet boost"})).toBeInTheDocument();
        expect(screen.getByText("Carpet boost")).toHaveClass(/visuallyHidden/);
    });

    it("does not call onChange when disabled", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<Switch checked={false} onChange={onChange} label="Carpet boost" disabled/>);

        await user.click(screen.getByRole("switch", {name: "Carpet boost"}));
        expect(onChange).not.toHaveBeenCalled();
    });
});
