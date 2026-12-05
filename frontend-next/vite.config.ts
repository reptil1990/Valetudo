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
        alias: [
            {find: "@api", replacement: fromHere("../frontend/src/api")},
            {find: "@classic", replacement: fromHere("../frontend/src")},
            // The classic StructureManager imports this structure, which shows its details in an MUI dialog
            {
                find: /^\.\/structures\/map_structures\/ObstacleMapStructure$/,
                replacement: fromHere("src/map/engine/ObstacleMapStructure.ts"),
            },
        ],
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
