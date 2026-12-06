import { describe, expect, it } from "vitest";
import { authHints, authPayload, enablesAuth, validateAuth } from "../authForm";

const off = {enabled: false, username: "valetudo", password: ""};
const on = {enabled: true, username: "valetudo", password: ""};

describe("validateAuth", () => {
    it("requires a password to switch basic auth on, which the robot refuses otherwise", () => {
        expect(validateAuth({...on, password: ""}, off)).toEqual({password: "This field is required"});
        expect(validateAuth({...on, password: "x"}, off)).toEqual({});
        expect(validateAuth({...off, username: ""}, off)).toEqual({});
    });

    it("does not block an enabled basic auth without a password, which the robot and the old page accept", () => {
        expect(validateAuth({...on, username: "other"}, on)).toEqual({});
    });
});

describe("authHints", () => {
    it("says that saving an enabled basic auth without a password stores an empty one", () => {
        expect(authHints({...on, username: "other"}, on).password).toMatch(/empty password/);
        expect(authHints({...on, password: "x"}, on)).toEqual({});
        expect(authHints(on, off)).toEqual({});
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
