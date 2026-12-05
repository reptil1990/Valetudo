import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClassicLink, classicUrl } from "../ClassicLink";

describe("classicUrl", () => {
    it("points from /next/ back into the classic UI's hash router", () => {
        expect(classicUrl("/robot/consumables")).toBe("../#/robot/consumables");
        expect(classicUrl("/")).toBe("../#/");
    });
});

describe("ClassicLink", () => {
    it("renders a plain link to the classic page", () => {
        render(<ClassicLink to="/robot/consumables">Consumables</ClassicLink>);

        expect(screen.getByRole("link", {name: "Consumables"})).toHaveAttribute("href", "../#/robot/consumables");
    });
});
