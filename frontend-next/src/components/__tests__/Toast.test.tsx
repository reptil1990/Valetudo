import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Toast } from "../Toast";

describe("Toast", () => {
    it("renders the message and announces errors as alerts", () => {
        render(<Toast variant="error" message="Failed to start"/>);

        expect(screen.getByRole("alert")).toHaveTextContent("Failed to start");
    });

    it("announces other variants as status", () => {
        render(<Toast variant="success" message="Saved"/>);

        expect(screen.getByRole("status")).toHaveTextContent("Saved");
    });

    it("calls onClose from the dismiss button", async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        render(<Toast variant="info" message="Map updated" onClose={onClose}/>);

        await user.click(screen.getByRole("button", {name: "Dismiss"}));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("forwards its ref and does not leak notistack props to the DOM", () => {
        const ref = React.createRef<HTMLDivElement>();
        const notistackProps = {
            id: 4,
            persist: false,
            hideIconVariant: false,
            iconVariant: {},
            anchorOrigin: {vertical: "bottom", horizontal: "left"},
            autoHideDuration: 5000,
        };
        render(<Toast ref={ref} variant="default" message="Hello" {...notistackProps}/>);

        const toast = screen.getByRole("status");
        expect(ref.current).toBe(toast);
        for (const name of ["persist", "hideiconvariant", "iconvariant", "anchororigin", "autohideduration"]) {
            expect(toast).not.toHaveAttribute(name);
        }
    });
});
