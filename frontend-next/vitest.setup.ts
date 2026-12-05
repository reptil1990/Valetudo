import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";
import { mockMatchMedia } from "./src/test/matchMedia";

// jsdom has no matchMedia; every query starts out unmatched (phone, light preference)
beforeEach(() => {
    mockMatchMedia();
});

afterEach(() => {
    cleanup();
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    window.location.hash = "";
});
