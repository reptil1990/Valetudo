import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const fromHere = (relativePath: string): string => {
    return fileURLToPath(new URL(relativePath, import.meta.url));
};

export default defineConfig({
    base: "./",
    plugins: [react()],
    resolve: {
        alias: {
            "@api": fromHere("../frontend/src/api"),
            "@classic": fromHere("../frontend/src"),
        },
        // Files imported from ../frontend would otherwise resolve these from frontend/node_modules
        dedupe: ["react", "react-dom", "axios", "@tanstack/react-query"],
    },
    build: {
        outDir: "build",
        emptyOutDir: true,
    },
    test: {
        environment: "jsdom",
        globals: false,
        css: true,
        setupFiles: ["./vitest.setup.ts"],
    },
});
