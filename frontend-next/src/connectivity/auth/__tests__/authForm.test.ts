import { describe, expect, it } from "vitest";
import { authPayload, enablesAuth, validateAuth } from "../authForm";

describe("validateAuth", () => {
    it("requires a password while basic auth is enabled", () => {
        expect(validateAuth({enabled: true, username: "valetudo", password: ""})).toEqual({password: "This field is required"});
        expect(validateAuth({enabled: true, username: "valetudo", password: "x"})).toEqual({});
        expect(validateAuth({enabled: false, username: "", password: ""})).toEqual({});
    });
});

describe("enablesAuth", () => {
    it("is true only when switching basic auth on", () => {
        expect(enablesAuth({enabled: true, username: "a", password: "b"}, {enabled: false, username: "a", password: ""})).toBe(true);
        expect(enablesAuth({enabled: true, username: "a", password: "b"}, {enabled: true, username: "a", password: ""})).toBe(false);
        expect(enablesAuth({enabled: false, username: "a", password: ""}, {enabled: true, username: "a", password: ""})).toBe(false);
    });
});

describe("authPayload", () => {
    it("has exactly the old page's fields", () => {
        expect(authPayload({enabled: true, username: "valetudo", password: "pw"})).toEqual({enabled: true, username: "valetudo", password: "pw"});
    });
});
