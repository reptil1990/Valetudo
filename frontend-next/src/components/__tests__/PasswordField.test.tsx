import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PasswordField } from "../PasswordField";

const Controlled = (): React.ReactElement => {
    const [value, setValue] = React.useState("");

    return <PasswordField label="Password" value={value} onChange={setValue}/>;
};

describe("PasswordField", () => {
    it("hides the password until the visibility toggle is pressed", async () => {
        const user = userEvent.setup();
        render(<Controlled/>);

        const field = screen.getByLabelText("Password");
        await user.type(field, "hunter2");
        expect(field).toHaveValue("hunter2");
        expect(field).toHaveAttribute("type", "password");
        expect(field).toHaveAttribute("autocomplete", "off");

        const toggle = screen.getByRole("button", {name: "Show password", pressed: false});
        await user.click(toggle);
        expect(field).toHaveAttribute("type", "text");
        expect(toggle).toHaveAttribute("aria-pressed", "true");

        await user.click(toggle);
        expect(field).toHaveAttribute("type", "password");
        expect(toggle).toHaveAttribute("aria-pressed", "false");
    });

    it("announces an error", () => {
        render(<PasswordField label="Password" value="" onChange={vi.fn()} error="Required"/>);

        const field = screen.getByLabelText("Password");
        expect(field).toHaveAttribute("aria-invalid", "true");
        expect(field).toHaveAccessibleDescription("Required");
    });

    it("disables the field and the toggle", () => {
        render(<PasswordField label="Password" value="secret" onChange={vi.fn()} disabled/>);

        expect(screen.getByLabelText("Password")).toBeDisabled();
        expect(screen.getByRole("button", {name: "Show password"})).toBeDisabled();
    });
});
