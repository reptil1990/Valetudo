import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KeyValueList } from "../KeyValueList";

describe("KeyValueList", () => {
    it("pairs each label with its value in order", () => {
        render(
            <KeyValueList
                items={[
                    {label: "Version", value: "2026.12.0"},
                    {label: "Uptime", value: <strong>3 days</strong>},
                ]}
            />
        );

        expect(screen.getAllByRole("term").map(term => term.textContent)).toEqual(["Version", "Uptime"]);
        expect(screen.getAllByRole("definition").map(definition => definition.textContent)).toEqual(["2026.12.0", "3 days"]);
        expect(screen.getByText("3 days").tagName).toBe("STRONG");
    });

    it("renders nothing but an empty list without items", () => {
        const {container} = render(<KeyValueList items={[]}/>);

        expect(container.querySelector("dl")).toBeEmptyDOMElement();
    });
});
