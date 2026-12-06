import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { mockMatchMedia, setMediaQuery } from "../../test/matchMedia";
import { ThemeProvider, useTheme } from "../ThemeProvider";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const STORAGE_KEY = "valetudo-next-palette-mode";
const CLASSIC_STORAGE_KEY = "palette-mode";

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
        window.localStorage.setItem(STORAGE_KEY, "\"purple\"");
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
        window.localStorage.setItem(STORAGE_KEY, "not json");

        renderProbe();

        expect(screen.getByTestId("setting")).toHaveTextContent("auto");
        expect(screen.getByTestId("mode")).toHaveTextContent("light");
    });

    it("reads its own stored value", () => {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify("dark"));

        renderProbe();

        expect(screen.getByTestId("setting")).toHaveTextContent("dark");
        expect(screen.getByTestId("mode")).toHaveTextContent("dark");
        expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    });

    it("ignores the value the classic UI stores", () => {
        window.localStorage.setItem(CLASSIC_STORAGE_KEY, JSON.stringify("dark"));

        renderProbe();

        expect(screen.getByTestId("setting")).toHaveTextContent("auto");
        expect(screen.getByTestId("mode")).toHaveTextContent("light");
    });

    it("persists every setting under its own key and leaves the classic key alone", async () => {
        const user = userEvent.setup();
        window.localStorage.setItem(CLASSIC_STORAGE_KEY, JSON.stringify("dark"));
        mockMatchMedia({[DARK_QUERY]: true});
        let {unmount} = renderProbe();

        await user.click(screen.getByRole("button", {name: "light"}));

        expect(window.localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify("light"));
        expect(document.documentElement).toHaveAttribute("data-theme", "light");

        unmount();
        ({unmount} = renderProbe());

        expect(screen.getByTestId("setting")).toHaveTextContent("light");
        expect(screen.getByTestId("mode")).toHaveTextContent("light");

        await user.click(screen.getByRole("button", {name: "auto"}));

        expect(window.localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify("auto"));
        expect(screen.getByTestId("mode")).toHaveTextContent("dark");
        expect(window.localStorage.getItem(CLASSIC_STORAGE_KEY)).toBe(JSON.stringify("dark"));

        unmount();
        renderProbe();

        expect(screen.getByTestId("setting")).toHaveTextContent("auto");
    });
});
