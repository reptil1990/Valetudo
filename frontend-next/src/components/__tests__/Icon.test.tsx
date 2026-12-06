import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon, iconNames } from "../Icon";

describe("Icon", () => {
    it("provides the full icon set", () => {
        expect([...iconNames].sort()).toEqual([
            "back", "battery", "check", "close", "consumables", "dock", "drive", "expand", "fan", "home", "map",
            "minus", "mode", "moon", "more", "pause", "play", "plus", "retry", "rooms", "stop", "sun", "timer", "water",
        ]);
    });

    it.each(iconNames)("renders %s as a decorative svg of the requested size", name => {
        const {container} = render(<Icon name={name} size={32}/>);
        const svg = container.querySelector("svg")!;

        expect(svg).toHaveAttribute("aria-hidden", "true");
        expect(svg).toHaveAttribute("width", "32");
        expect(svg.childElementCount).toBeGreaterThan(0);
    });
});
