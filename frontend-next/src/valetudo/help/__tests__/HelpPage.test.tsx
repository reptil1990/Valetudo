import { render, screen } from "@testing-library/react";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import HelpPage from "../../HelpPage";
import { splitSections } from "../splitSections";

describe("splitSections", () => {
    it("splits markdown at level-3 headings and keeps the intro", () => {
        expect(splitSections("\nIntro text\n\n### First?\n\nAnswer one.\n\n### Second?\nAnswer two.\n")).toEqual([
            {title: undefined, body: "Intro text"},
            {title: "First?", body: "Answer one."},
            {title: "Second?", body: "Answer two."},
        ]);
    });

    it("skips an empty intro", () => {
        expect(splitSections("### Only\n\nBody")).toEqual([{title: "Only", body: "Body"}]);
    });
});

describe("HelpPage", () => {
    it("shows the classic help text as one tile per question", async () => {
        render(<MemoryRouter><HelpPage/></MemoryRouter>);

        expect(screen.getByRole("heading", {name: "General help", level: 1})).toBeInTheDocument();
        expect(await screen.findByText(/Please note that this is just the general help section/)).toBeInTheDocument();

        expect(screen.getByRole("region", {name: "What are those triangles on the map?"})).toHaveTextContent("Those are segment labels.");
        expect(screen.getByRole("region", {name: "How do I open the controls of the home page on mobile?"})).toHaveTextContent("Just tap on the bar at the bottom of the screen.");
        expect(await screen.findByText(/long-press the button that would start the action/)).toBeInTheDocument();
    });
});
