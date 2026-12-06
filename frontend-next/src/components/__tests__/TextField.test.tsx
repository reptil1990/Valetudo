import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TextField } from "../TextField";

const Controlled = (): React.ReactElement => {
    const [value, setValue] = React.useState("");

    return <TextField label="Name" value={value} onChange={setValue}/>;
};

describe("TextField", () => {
    it("is labelled and reports the typed text", async () => {
        const user = userEvent.setup();
        render(<Controlled/>);

        const field = screen.getByRole("textbox", {name: "Name"});
        await user.type(field, "Kitchen");

        expect(field).toHaveValue("Kitchen");
    });

    it("announces an error", () => {
        render(<TextField label="Port" value="99999" onChange={vi.fn()} error="Must be at most 65535"/>);

        const field = screen.getByRole("textbox", {name: "Port"});
        expect(field).toHaveAttribute("aria-invalid", "true");
        expect(field).toHaveAccessibleDescription("Must be at most 65535");
    });

    it("passes the input type and disabled state through", () => {
        render(<TextField label="Password" type="password" value="" onChange={vi.fn()} disabled/>);

        const field = screen.getByLabelText("Password");
        expect(field).toHaveAttribute("type", "password");
        expect(field).toBeDisabled();
    });

    it("shows a placeholder while empty", () => {
        render(<TextField label="URL" value="" onChange={vi.fn()} placeholder="https://"/>);

        expect(screen.getByPlaceholderText("https://")).toBe(screen.getByRole("textbox", {name: "URL"}));
    });
});
