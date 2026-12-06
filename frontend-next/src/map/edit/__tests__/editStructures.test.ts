import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RawMapData, RawMapEntity, RawMapEntityType } from "@api/RawMapData";
import { ValetudoMapAnnotationType, ValetudoRestrictedZoneType } from "@api/types";
import CurtainClientStructure from "@classic/map/structures/client_structures/CurtainClientStructure";
import CuttingLineClientStructure from "@classic/map/structures/client_structures/CuttingLineClientStructure";
import NoGoAreaClientStructure from "@classic/map/structures/client_structures/NoGoAreaClientStructure";
import NoMopAreaClientStructure from "@classic/map/structures/client_structures/NoMopAreaClientStructure";
import RampClientStructure from "@classic/map/structures/client_structures/RampClientStructure";
import ThresholdClientStructure from "@classic/map/structures/client_structures/ThresholdClientStructure";
import VirtualWallClientStructure from "@classic/map/structures/client_structures/VirtualWallClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";
import GlassLineClientStructure from "../../glass/GlassLineClientStructure";
import {
    annotationsPayload,
    createStructure,
    glassLinesPayload,
    glassLineStructures,
    isStructureOf,
    payloadKey,
    restrictionsPayload,
    structuresFromMap,
} from "../editStructures";
import { stubDOMGeometry } from "../../../test/domGeometry";

const toPixel = (p: PointCoordinates): PointCoordinates => ({x: Math.floor(p.x / 5), y: Math.floor(p.y / 5)});
const toCm = (p: PointCoordinates): PointCoordinates => ({x: p.x * 5, y: p.y * 5});

const entity = (type: RawMapEntityType, points: number[]): RawMapEntity => {
    return {type: type, points: points, metaData: {}} as RawMapEntity;
};

const mapWith = (entities: RawMapEntity[]): RawMapData => {
    return {entities: entities} as RawMapData;
};

describe("editStructures", () => {
    beforeEach(() => {
        stubDOMGeometry();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("loads walls, no-go and no-mop zones from the map as inactive structures in pixel space", () => {
        const structures = structuresFromMap("restrictions", mapWith([
            entity(RawMapEntityType.NoMopArea, [500, 500, 600, 500, 600, 600, 500, 600]),
            entity(RawMapEntityType.VirtualWall, [100, 200, 300, 400]),
            entity(RawMapEntityType.NoGoArea, [1000, 1000, 1100, 1000, 1100, 1100, 1000, 1100]),
            entity(RawMapEntityType.Threshold, [1, 2, 3, 4]),
            entity(RawMapEntityType.ChargerLocation, [0, 0]),
        ]), toPixel);

        expect(structures.map(s => s.type)).toEqual([
            NoMopAreaClientStructure.TYPE,
            VirtualWallClientStructure.TYPE,
            NoGoAreaClientStructure.TYPE,
        ]);
        const wall = structures[1] as VirtualWallClientStructure;
        expect([wall.x0, wall.y0, wall.x1, wall.y1]).toEqual([20, 40, 60, 80]);
        expect(wall.active).toBe(false);
        const noGo = structures[2] as NoGoAreaClientStructure;
        expect([noGo.x0, noGo.y0, noGo.x1, noGo.y1, noGo.x2, noGo.y2, noGo.x3, noGo.y3]).toEqual([200, 200, 220, 200, 220, 220, 200, 220]);
    });

    it("loads thresholds, curtains and ramps from the map", () => {
        const structures = structuresFromMap("annotations", mapWith([
            entity(RawMapEntityType.Ramp, [0, 0, 50, 0, 50, 50, 0, 50]),
            entity(RawMapEntityType.Threshold, [10, 20, 30, 40]),
            entity(RawMapEntityType.Curtain, [15, 25, 35, 45]),
            entity(RawMapEntityType.VirtualWall, [1, 2, 3, 4]),
        ]), toPixel);

        expect(structures.map(s => s.type)).toEqual([
            RampClientStructure.TYPE,
            ThresholdClientStructure.TYPE,
            CurtainClientStructure.TYPE,
        ]);
        const ramp = structures[0] as RampClientStructure;
        expect([ramp.x0, ramp.y0, ramp.x1, ramp.y1, ramp.x2, ramp.y2, ramp.x3, ramp.y3]).toEqual([0, 0, 10, 0, 10, 10, 0, 10]);
    });

    it("builds the restrictions payload like the classic UI: walls, then no-go zones, then no-mop zones", () => {
        const payload = restrictionsPayload([
            new NoMopAreaClientStructure(1, 1, 2, 1, 2, 2, 1, 2, false),
            new VirtualWallClientStructure(10, 20, 30, 40, false),
            new NoGoAreaClientStructure(5, 5, 6, 5, 6, 6, 5, 6, false),
            new ThresholdClientStructure(0, 0, 1, 1, false),
        ], toCm);

        expect(payload).toEqual({
            virtualWalls: [
                {points: {pA: {x: 50, y: 100}, pB: {x: 150, y: 200}}},
            ],
            restrictedZones: [
                {
                    type: ValetudoRestrictedZoneType.Regular,
                    points: {pA: {x: 25, y: 25}, pB: {x: 30, y: 25}, pC: {x: 30, y: 30}, pD: {x: 25, y: 30}},
                },
                {
                    type: ValetudoRestrictedZoneType.Mop,
                    points: {pA: {x: 5, y: 5}, pB: {x: 10, y: 5}, pC: {x: 10, y: 10}, pD: {x: 5, y: 10}},
                },
            ],
        });
    });

    it("builds the annotations payload: thresholds, then curtains, then ramps", () => {
        const payload = annotationsPayload([
            new RampClientStructure(0, 0, 1, 0, 1, 1, 0, 1, false),
            new CurtainClientStructure(2, 2, 3, 3, false),
            new ThresholdClientStructure(4, 4, 5, 5, false),
            new VirtualWallClientStructure(0, 0, 1, 1, false),
        ], toCm);

        expect(payload).toEqual([
            {type: ValetudoMapAnnotationType.Threshold, points: [{x: 20, y: 20}, {x: 25, y: 25}]},
            {type: ValetudoMapAnnotationType.Curtain, points: [{x: 10, y: 10}, {x: 15, y: 15}]},
            {
                type: ValetudoMapAnnotationType.Ramp,
                points: [{x: 0, y: 0}, {x: 5, y: 0}, {x: 5, y: 5}, {x: 0, y: 5}],
            },
        ]);
    });

    it("creates new structures around the viewport centre with the classic sizes, active", () => {
        const center = {x: 100, y: 100};

        const wall = createStructure("wall", center) as VirtualWallClientStructure;
        expect(wall.type).toBe(VirtualWallClientStructure.TYPE);
        expect([wall.x0, wall.y0, wall.x1, wall.y1, wall.active]).toEqual([85, 85, 115, 115, true]);

        const noGo = createStructure("noGo", center) as NoGoAreaClientStructure;
        expect([noGo.x0, noGo.y0, noGo.x1, noGo.y1, noGo.x2, noGo.y2, noGo.x3, noGo.y3]).toEqual([85, 85, 115, 85, 115, 115, 85, 115]);
        expect(createStructure("noMop", center).type).toBe(NoMopAreaClientStructure.TYPE);

        const threshold = createStructure("threshold", center) as ThresholdClientStructure;
        expect([threshold.x0, threshold.y0, threshold.x1, threshold.y1]).toEqual([90, 90, 110, 110]);
        expect(createStructure("curtain", center).type).toBe(CurtainClientStructure.TYPE);

        const ramp = createStructure("ramp", center) as RampClientStructure;
        expect([ramp.x0, ramp.y0, ramp.x2, ramp.y2]).toEqual([95, 95, 105, 105]);

        const line = createStructure("cuttingLine", center) as CuttingLineClientStructure;
        expect(line.type).toBe(CuttingLineClientStructure.TYPE);
        expect([line.x0, line.y0, line.x1, line.y1]).toEqual([85, 85, 115, 115]);

        const glass = createStructure("glassLine", center) as GlassLineClientStructure;
        expect(glass.type).toBe(GlassLineClientStructure.TYPE);
        expect([glass.x0, glass.y0, glass.x1, glass.y1, glass.active]).toEqual([85, 85, 115, 115, true]);
    });

    it("turns saved glass lines into inactive structures and back into whole, non-negative centimetres", () => {
        const structures = glassLineStructures([{x1: 2350, y1: 1485, x2: 2350, y2: 1700}], toPixel);

        expect(structures.map(s => s.type)).toEqual([GlassLineClientStructure.TYPE]);
        const line = structures[0] as GlassLineClientStructure;
        expect([line.x0, line.y0, line.x1, line.y1, line.active]).toEqual([470, 297, 470, 340, false]);
        expect(isStructureOf("glass", line)).toBe(true);
        expect(isStructureOf("restrictions", line)).toBe(false);

        expect(glassLinesPayload([
            line,
            new GlassLineClientStructure(-3, 10.3, 20.55, 30, false),
            new VirtualWallClientStructure(0, 0, 1, 1, false),
        ], toCm)).toEqual([
            {x1: 2350, y1: 1485, x2: 2350, y2: 1700},
            {x1: 0, y1: 52, x2: 103, y2: 150},
        ]);
        expect(payloadKey("glass", structures, toCm)).toBe(JSON.stringify([{x1: 2350, y1: 1485, x2: 2350, y2: 1700}]));
    });
});
