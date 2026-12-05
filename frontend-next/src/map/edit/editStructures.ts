import { RawMapData, RawMapEntityType } from "@api/RawMapData";
import {
    CombinedVirtualRestrictionsUpdateRequestParameters,
    ValetudoMapAnnotation,
    ValetudoMapAnnotationType,
    ValetudoRestrictedZone,
    ValetudoRestrictedZoneType,
} from "@api/types";
import ClientStructure from "@classic/map/structures/client_structures/ClientStructure";
import CurtainClientStructure from "@classic/map/structures/client_structures/CurtainClientStructure";
import CuttingLineClientStructure from "@classic/map/structures/client_structures/CuttingLineClientStructure";
import NoGoAreaClientStructure from "@classic/map/structures/client_structures/NoGoAreaClientStructure";
import NoMopAreaClientStructure from "@classic/map/structures/client_structures/NoMopAreaClientStructure";
import RampClientStructure from "@classic/map/structures/client_structures/RampClientStructure";
import RestrictedZoneClientStructure from "@classic/map/structures/client_structures/RestrictedZoneClientStructure";
import ThresholdClientStructure from "@classic/map/structures/client_structures/ThresholdClientStructure";
import VirtualWallClientStructure from "@classic/map/structures/client_structures/VirtualWallClientStructure";
import type { PointCoordinates } from "@classic/map/utils/types";

export type EditMode = "rooms" | "restrictions" | "annotations";
export type StructureMode = Exclude<EditMode, "rooms">;
export type StructureKind = "wall" | "noGo" | "noMop" | "threshold" | "curtain" | "ramp" | "cuttingLine";
export type Converter = (point: PointCoordinates) => PointCoordinates;

const ofType = <T extends ClientStructure>(structures: ClientStructure[], type: string): T[] => {
    return structures.filter(s => s.type === type) as T[];
};

// Mirrors the classic EditMap: map entities in cm become inactive client structures in pixel space
export const structuresFromMap = (mode: StructureMode, rawMap: RawMapData, toPixel: Converter): ClientStructure[] => {
    const structures: ClientStructure[] = [];

    rawMap.entities.forEach(e => {
        const p = (index: number): PointCoordinates => toPixel({x: e.points[index * 2], y: e.points[index * 2 + 1]});

        if (mode === "restrictions") {
            switch (e.type) {
                case RawMapEntityType.VirtualWall: {
                    const [p0, p1] = [p(0), p(1)];
                    structures.push(new VirtualWallClientStructure(p0.x, p0.y, p1.x, p1.y, false));
                    break;
                }
                case RawMapEntityType.NoGoArea: {
                    const [p0, p1, p2, p3] = [p(0), p(1), p(2), p(3)];
                    structures.push(new NoGoAreaClientStructure(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, false));
                    break;
                }
                case RawMapEntityType.NoMopArea: {
                    const [p0, p1, p2, p3] = [p(0), p(1), p(2), p(3)];
                    structures.push(new NoMopAreaClientStructure(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, false));
                    break;
                }
            }
        } else {
            switch (e.type) {
                case RawMapEntityType.Threshold: {
                    const [p0, p1] = [p(0), p(1)];
                    structures.push(new ThresholdClientStructure(p0.x, p0.y, p1.x, p1.y, false));
                    break;
                }
                case RawMapEntityType.Curtain: {
                    const [p0, p1] = [p(0), p(1)];
                    structures.push(new CurtainClientStructure(p0.x, p0.y, p1.x, p1.y, false));
                    break;
                }
                case RawMapEntityType.Ramp: {
                    const [p0, p1, p2, p3] = [p(0), p(1), p(2), p(3)];
                    structures.push(new RampClientStructure(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, false));
                    break;
                }
            }
        }
    });

    return structures;
};

export const isStructureOf = (mode: StructureMode, structure: ClientStructure): boolean => {
    const types = mode === "restrictions" ?
        [VirtualWallClientStructure.TYPE, NoGoAreaClientStructure.TYPE, NoMopAreaClientStructure.TYPE] :
        [ThresholdClientStructure.TYPE, CurtainClientStructure.TYPE, RampClientStructure.TYPE];

    return types.includes(structure.type);
};

export const restrictionsPayload = (structures: ClientStructure[], toCm: Converter): CombinedVirtualRestrictionsUpdateRequestParameters => {
    const zones = [
        ...ofType<RestrictedZoneClientStructure>(structures, NoGoAreaClientStructure.TYPE),
        ...ofType<RestrictedZoneClientStructure>(structures, NoMopAreaClientStructure.TYPE),
    ];

    return {
        virtualWalls: ofType<VirtualWallClientStructure>(structures, VirtualWallClientStructure.TYPE).map(w => {
            return {
                points: {
                    pA: toCm({x: w.x0, y: w.y0}),
                    pB: toCm({x: w.x1, y: w.y1}),
                },
            };
        }),
        restrictedZones: zones.map((z): ValetudoRestrictedZone => {
            return {
                type: z.type === NoMopAreaClientStructure.TYPE ? ValetudoRestrictedZoneType.Mop : ValetudoRestrictedZoneType.Regular,
                points: {
                    pA: toCm({x: z.x0, y: z.y0}),
                    pB: toCm({x: z.x1, y: z.y1}),
                    pC: toCm({x: z.x2, y: z.y2}),
                    pD: toCm({x: z.x3, y: z.y3}),
                },
            };
        }),
    };
};

export const annotationsPayload = (structures: ClientStructure[], toCm: Converter): ValetudoMapAnnotation[] => {
    const lines = (type: string, annotationType: ValetudoMapAnnotationType): ValetudoMapAnnotation[] => {
        return ofType<ThresholdClientStructure>(structures, type).map(l => {
            return {
                type: annotationType,
                points: [toCm({x: l.x0, y: l.y0}), toCm({x: l.x1, y: l.y1})],
            };
        });
    };

    return [
        ...lines(ThresholdClientStructure.TYPE, ValetudoMapAnnotationType.Threshold),
        ...lines(CurtainClientStructure.TYPE, ValetudoMapAnnotationType.Curtain),
        ...ofType<RampClientStructure>(structures, RampClientStructure.TYPE).map(r => {
            return {
                type: ValetudoMapAnnotationType.Ramp,
                points: [
                    toCm({x: r.x0, y: r.y0}),
                    toCm({x: r.x1, y: r.y1}),
                    toCm({x: r.x2, y: r.y2}),
                    toCm({x: r.x3, y: r.y3}),
                ],
            };
        }),
    ];
};

// Equal keys mean the robot would receive the same payload, so nothing needs saving
export const payloadKey = (mode: StructureMode, structures: ClientStructure[], toCm: Converter): string => {
    return JSON.stringify(mode === "restrictions" ? restrictionsPayload(structures, toCm) : annotationsPayload(structures, toCm));
};

// Sizes and corner order as the classic EditMap places new structures around the viewport centre
export const createStructure = (kind: StructureKind, center: PointCoordinates): ClientStructure => {
    const {x, y} = center;

    switch (kind) {
        case "wall":
            return new VirtualWallClientStructure(x - 15, y - 15, x + 15, y + 15, true);
        case "cuttingLine":
            return new CuttingLineClientStructure(x - 15, y - 15, x + 15, y + 15, true);
        case "noGo":
            return new NoGoAreaClientStructure(x - 15, y - 15, x + 15, y - 15, x + 15, y + 15, x - 15, y + 15, true);
        case "noMop":
            return new NoMopAreaClientStructure(x - 15, y - 15, x + 15, y - 15, x + 15, y + 15, x - 15, y + 15, true);
        case "threshold":
            return new ThresholdClientStructure(x - 10, y - 10, x + 10, y + 10, true);
        case "curtain":
            return new CurtainClientStructure(x - 10, y - 10, x + 10, y + 10, true);
        case "ramp":
            return new RampClientStructure(x - 5, y - 5, x + 5, y - 5, x + 5, y + 5, x - 5, y + 5, true);
    }
};
