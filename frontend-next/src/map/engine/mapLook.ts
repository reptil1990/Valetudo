import { considerHiDPI } from "@classic/map/utils/helpers";

// Symbol sizes are CSS pixels and stay the same at every zoom level: 0.7 times the sizes of the approved mockup

// Canvas pixels for CSS pixels, without the rounding of considerHiDPI
export const hiDpi = (cssPixels: number): number => {
    return cssPixels * considerHiDPI(1000) / 1000;
};

// Without DOMPoint, which jsdom lacks
export const toScreenSpace = (m: DOMMatrixInit, x: number, y: number): { x: number, y: number } => {
    return {
        x: (m.a ?? 1) * x + (m.c ?? 0) * y + (m.e ?? 0),
        y: (m.b ?? 0) * x + (m.d ?? 1) * y + (m.f ?? 0),
    };
};

export const traceRoundedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
};

export const ROBOT = {
    radius: 12,
    body: "#ffffff",
    ring: "#3b82f6",
    ringWidth: 2,
    turret: "#dfe6f5",
    dot: "#3b82f6",
    halo: "rgba(59, 130, 246, 0.4)",
    cone: "rgba(255, 255, 255, 0.55)",
};

export const CHARGER = {
    size: 22,
    body: "#22c55e",
    ring: "rgba(255, 255, 255, 0.85)",
    ringWidth: 2,
    bolt: "#ffffff",
};

const SYMBOL_SHADOW = {color: "rgba(0, 0, 0, 0.5)", blur: 8, offsetY: 2};

// `angle` in degrees, clockwise from "up", like the robot position entity
export const drawRobot = (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number): void => {
    const r = hiDpi(ROBOT.radius);

    ctx.save();
    ctx.translate(x, y);

    const halo = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.6);
    halo.addColorStop(0, ROBOT.halo);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.6, 0, 2 * Math.PI);
    ctx.fill();

    ctx.rotate(angle * Math.PI / 180);

    const cone = ctx.createRadialGradient(0, 0, r, 0, 0, r * 2.5);
    cone.addColorStop(0, ROBOT.cone);
    cone.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 2.5, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.shadowColor = SYMBOL_SHADOW.color;
    ctx.shadowBlur = hiDpi(SYMBOL_SHADOW.blur);
    ctx.shadowOffsetY = hiDpi(SYMBOL_SHADOW.offsetY);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 2 * Math.PI);
    ctx.fillStyle = ROBOT.body;
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = hiDpi(ROBOT.ringWidth);
    ctx.strokeStyle = ROBOT.ring;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -r * 0.18, r * 0.42, 0, 2 * Math.PI);
    ctx.fillStyle = ROBOT.turret;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, -r * 0.18, r * 0.16, 0, 2 * Math.PI);
    ctx.fillStyle = ROBOT.dot;
    ctx.fill();

    ctx.restore();
};

const drawBolt = (ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(1.5, -8);
    ctx.lineTo(-5, 1.5);
    ctx.lineTo(-0.5, 1.5);
    ctx.lineTo(-1.5, 8);
    ctx.lineTo(5, -1.5);
    ctx.lineTo(0.5, -1.5);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
};

export const drawCharger = (ctx: CanvasRenderingContext2D, x: number, y: number): void => {
    const s = hiDpi(CHARGER.size);

    ctx.save();
    ctx.shadowColor = SYMBOL_SHADOW.color;
    ctx.shadowBlur = hiDpi(SYMBOL_SHADOW.blur);
    ctx.shadowOffsetY = hiDpi(SYMBOL_SHADOW.offsetY);
    traceRoundedRect(ctx, x - s / 2, y - s / 2, s, s, s * 0.3);
    ctx.fillStyle = CHARGER.body;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.lineWidth = hiDpi(CHARGER.ringWidth);
    ctx.strokeStyle = CHARGER.ring;
    ctx.stroke();
    ctx.restore();

    drawBolt(ctx, x, y, s / 26, CHARGER.bolt);
};
