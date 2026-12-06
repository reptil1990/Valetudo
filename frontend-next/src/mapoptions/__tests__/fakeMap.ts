import { vi } from "vitest";
import type { MapContent, MapEngine, MapEngineEvents } from "../../map/engine/MapEngine";

// Stands in for the canvas engine of InteractiveMap
export class FakeEngine {
    readonly content: MapContent[] = [];
    readonly subscribed: Array<keyof MapEngineEvents> = [];
    readonly setInteractionMode = vi.fn();

    setMapContent(content: MapContent): void {
        this.content.push(content);
    }

    on(event: keyof MapEngineEvents): () => void {
        this.subscribed.push(event);

        return () => undefined;
    }
}

export const fakeMap = {engine: new FakeEngine()};

export const asEngine = (engine: FakeEngine): MapEngine => {
    return engine as unknown as MapEngine;
};
