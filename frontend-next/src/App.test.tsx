import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
    afterEach(() => {
        document.documentElement.removeAttribute("data-theme");
    });

    it("renders the component gallery", () => {
        render(<App/>);

        expect(screen.getByRole("heading", {name: "Components", level: 1})).toBeInTheDocument();
    });

    it("switches the theme attribute from the gallery", async () => {
        const user = userEvent.setup();
        render(<App/>);

        expect(screen.getByRole("button", {name: "Dark"})).toHaveAttribute("aria-pressed", "true");

        await user.click(screen.getByRole("button", {name: "Light"}));
        expect(document.documentElement).toHaveAttribute("data-theme", "light");

        await user.click(screen.getByRole("button", {name: "Dark"}));
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    });
});
