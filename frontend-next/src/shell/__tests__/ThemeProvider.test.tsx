import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockMatchMedia, setMediaQuery } from "../../test/matchMedia";
import { ThemeProvider, useTheme } from "../ThemeProvider";

const DARK_QUERY = "(prefers-color-scheme: dark)";

const Probe = (): React.ReactElement => {
    const {mode, setting, setSetting} = useTheme();

    return (
        <div>
            <span data-testid="mode">{mode}</span>
            <span data-testid="setting">{setting}</span>
            <button type="button" onClick={() => setSetting("light")}>light</button>
            <button type="button" onClick={() => setSetting("auto")}>auto</button>
        </div>
    );
};

const renderProbe = (): ReturnType<typeof render> => {
    return render(
        <ThemeProvider>
            <Probe/>
        </ThemeProvider>
    );
};

describe("ThemeProvider", () => {
    it("treats an invalid stored value as auto and follows the system preference", () => {
        window.localStorage.setItem("palette-mode", "\"purple\"");
        mockMatchMedia({[DARK_QUERY]: true});

        renderProbe();

        expect(screen.getByTestId("setting")).toHaveTextContent("auto");
        expect(screen.getByTestId("mode")).toHaveTextContent("dark");
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");

        act(() => {
            setMediaQuery(DARK_QUERY, false);
        });

        expect(screen.getByTestId("mode")).toHaveTextContent("light");
        expect(document.documentElement).toHaveAttribute("data-theme", "light");
    });

    it("treats unparsable and absent values as auto", () => {
        window.localStorage.setItem("palette-mode", "not json");

        renderProbe();

        expect(screen.getByTestId("setting")).toHaveTextContent("auto");
        expect(screen.getByTestId("mode")).toHaveTextContent("light");
    });

    it("reads the value the classic UI stores", () => {
        window.localStorage.setItem("palette-mode", JSON.stringify("dark"));

        renderProbe();

        expect(screen.getByTestId("setting")).toHaveTextContent("dark");
        expect(screen.getByTestId("mode")).toHaveTextContent("dark");
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    });

    it("persists the setting across remounts and clears it for auto", async () => {
        const user = userEvent.setup();
        mockMatchMedia({[DARK_QUERY]: true});
        const {unmount} = renderProbe();

        await user.click(screen.getByRole("button", {name: "light"}));

        expect(window.localStorage.getItem("palette-mode")).toBe(JSON.stringify("light"));
        expect(document.documentElement).toHaveAttribute("data-theme", "light");

        unmount();
        renderProbe();

        expect(screen.getByTestId("setting")).toHaveTextContent("light");
        expect(screen.getByTestId("mode")).toHaveTextContent("light");

        await user.click(screen.getByRole("button", {name: "auto"}));

        expect(window.localStorage.getItem("palette-mode")).toBeNull();
        expect(screen.getByTestId("mode")).toHaveTextContent("dark");
    });
});
