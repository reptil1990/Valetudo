import { vi } from "vitest";

// jsdom has neither DOMMatrix nor DOMPoint; line structures create both in their constructor but only use them to draw
class FakeDOMMatrix {
    rotateFromVectorSelf(): FakeDOMMatrix {
        return this;
    }

    translate(): FakeDOMMatrix {
        return new FakeDOMMatrix();
    }

    multiply(): FakeDOMMatrix {
        return new FakeDOMMatrix();
    }
}

function FakeDOMPoint(x = 0, y = 0): { x: number, y: number } {
    return {x: x, y: y};
}

export const stubDOMGeometry = (): void => {
    vi.stubGlobal("DOMMatrix", FakeDOMMatrix);
    vi.stubGlobal("DOMPoint", FakeDOMPoint);
};
