import { describe, expect, it } from "vitest";
import type { RawMapData } from "@api/RawMapData";
import { preprocessMap } from "@api/mapUtils";
import fixtureMap from "../../../../../backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json";
import { createSegmentLookup, findSegmentAt } from "../hitTesting";

const map = preprocessMap(JSON.parse(JSON.stringify(fixtureMap)) as RawMapData);

describe("segment hit testing", () => {
    const lookup = createSegmentLookup(map.layers);

    it("finds the segment whose pixel contains the tap", () => {
        expect(findSegmentAt(lookup, {x: 695.4, y: 680.7})).toBe("3");
        expect(findSegmentAt(lookup, {x: 663, y: 618})).toBe("1");
    });

    it("finds nothing outside the segments", () => {
        expect(findSegmentAt(lookup, {x: 0, y: 0})).toBeNull();
        expect(findSegmentAt(lookup, {x: 10000, y: 10000})).toBeNull();
    });

    it("finds nothing on a wall, which is drawn above the segments", () => {
        // Also a pixel of segment 2
        expect(findSegmentAt(lookup, {x: 635, y: 635})).toBeNull();
    });

    it("finds nothing on a map without segments", () => {
        const empty = createSegmentLookup(map.layers.filter(l => {
            return l.type !== "segment";
        }));

        expect(findSegmentAt(empty, {x: 695, y: 680})).toBeNull();
    });
});
