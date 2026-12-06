import * as client from "@api/client";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithApi, resetResponses, responses } from "../../../robot/options/__tests__/apiMock";
import SystemInformationPage from "../../SystemInformationPage";

vi.mock("@api/client", async importOriginal => {
    const {mockClient} = await import("../../../robot/options/__tests__/apiMock");

    return mockClient(await importOriginal());
});

const MiB = 1024 * 1024;

const tile = (name: string): HTMLElement => screen.getByRole("region", {name: name});

const value = (region: HTMLElement, label: string): string | null => {
    const term = within(region).getByText(label, {selector: "dt"});

    return term.nextElementSibling?.textContent ?? null;
};

describe("SystemInformationPage", () => {
    beforeEach(() => {
        resetResponses();
        Object.assign(responses, {
            fetchRobotInformation: {manufacturer: "Valetudo", modelName: "MockRobot", implementation: "MockValetudoRobot", modelDetails: {supportedAttachments: [], supportedDockComponents: []}},
            fetchRobotProperties: {firmwareVersion: "1.0.0"},
            fetchValetudoVersionInformation: {release: "2026.10.0-r2", commit: "f2e818b6"},
            fetchValetudoInformation: {embedded: false, systemId: "abc-def", welcomeDialogDismissed: true},
            fetchSystemHostInfo: {
                hostname: "robot",
                arch: "arm64",
                mem: {total: 512 * MiB, free: 256 * MiB, valetudo_current: 64 * MiB, valetudo_max: 96 * MiB},
                uptime: 90061,
                load: {1: 0.1, 5: 0.2, 15: 0.3},
                cpus: [
                    {usage: {user: 10, nice: 0, sys: 5, idle: 84, irq: 1}},
                    {usage: {user: 20, nice: 1, sys: 4, idle: 75, irq: 0}},
                ],
            },
            fetchSystemRuntimeInfo: {
                uptime: 3725,
                argv: ["/usr/bin/valetudo", "--foo"],
                execArgv: ["--max-old-space-size=34"],
                execPath: "/usr/bin/valetudo",
                uid: 0,
                gid: 0,
                pid: 1234,
                versions: {node: "22.0.0", v8: "12.0"},
                env: {ZED: "last", ALPHA: "first"},
                phoenix: {canReincarnate: true, generation: 2},
            },
        });
        vi.mocked(client.fetchSystemHostInfo).mockClear();
        vi.mocked(client.fetchSystemRuntimeInfo).mockClear();
    });

    it("shows robot and Valetudo information", async () => {
        renderWithApi(<SystemInformationPage/>, []);

        expect(screen.getByRole("heading", {name: "System information", level: 1})).toBeInTheDocument();

        const robot = tile("Robot");
        await waitFor(() => expect(value(robot, "Manufacturer")).toBe("Valetudo"));
        expect(value(robot, "Model")).toBe("MockRobot");
        expect(value(robot, "Valetudo Implementation")).toBe("MockValetudoRobot");
        expect(value(robot, "Firmware Version")).toBe("1.0.0");

        const valetudo = tile("Valetudo");
        await waitFor(() => expect(value(valetudo, "Release")).toBe("2026.10.0-r2"));
        expect(value(valetudo, "Commit")).toBe("f2e818b6");
        expect(value(valetudo, "Embedded")).toBe("false");
        expect(value(valetudo, "System ID")).toBe("abc-def");
    });

    it("shows host information with memory and CPU bars", async () => {
        renderWithApi(<SystemInformationPage/>, []);

        const host = tile("System Host Information");
        await waitFor(() => expect(value(host, "Hostname")).toBe("robot"));
        expect(value(host, "Arch")).toBe("arm64");
        expect(value(host, "Uptime")).toBe("1d 01h 01m 01s");

        const memory = within(host).getByRole("img", {name: /^System Memory \(RAM\)/});
        expect(memory).toHaveAccessibleName("System Memory (RAM): System 192.00 MiB, Valetudo 64.00 MiB, Valetudo (Max) 96.00 MiB, Free 256.00 MiB");

        expect(within(host).getByRole("img", {name: "CPU 1: user 10 %, nice 0 %, sys 5 %, irq 1 %, idle 84 %"})).toBeInTheDocument();
        expect(within(host).getByRole("img", {name: "CPU 2: user 20 %, nice 1 %, sys 4 %, irq 0 %, idle 75 %"})).toBeInTheDocument();
    });

    it("shows runtime information with node and environment details", async () => {
        const user = userEvent.setup();
        renderWithApi(<SystemInformationPage/>, []);

        const runtime = tile("Runtime Information");
        await waitFor(() => expect(value(runtime, "Valetudo uptime")).toBe("0d 01h 02m 05s"));
        expect(value(runtime, "UID")).toBe("0");
        expect(value(runtime, "GID")).toBe("0");
        expect(value(runtime, "PID")).toBe("1234");
        expect(value(runtime, "Reincarnation")).toBe("Possible");
        expect(value(runtime, "Generation")).toBe("2");
        expect(value(runtime, "argv")).toBe("/usr/bin/valetudo --foo");

        await user.click(within(runtime).getByRole("button", {name: "Node"}));
        const node = screen.getByRole("dialog", {name: "Node information"});
        expect(node).toHaveTextContent("/usr/bin/valetudo");
        expect(node).toHaveTextContent("--max-old-space-size=34");
        expect(within(node).getByRole("row", {name: "node 22.0.0"})).toBeInTheDocument();
        await user.click(within(node).getByRole("button", {name: "Close"}));

        await user.click(within(runtime).getByRole("button", {name: "Environment"}));
        const env = screen.getByRole("dialog", {name: "Environment"});
        const rows = within(env).getAllByRole("row").slice(1).map(row => row.textContent);
        expect(rows).toEqual(["ALPHAfirst", "ZEDlast"]);
    });

    it("reloads host and runtime information on request", async () => {
        const user = userEvent.setup();
        renderWithApi(<SystemInformationPage/>, []);
        await waitFor(() => expect(value(tile("Runtime Information"), "PID")).toBe("1234"));
        vi.mocked(client.fetchSystemHostInfo).mockClear();
        vi.mocked(client.fetchSystemRuntimeInfo).mockClear();

        await user.click(screen.getByRole("button", {name: "Refresh System Host Information"}));
        await waitFor(() => expect(client.fetchSystemHostInfo).toHaveBeenCalledTimes(1));

        await user.click(screen.getByRole("button", {name: "Refresh Runtime Information"}));
        await waitFor(() => expect(client.fetchSystemRuntimeInfo).toHaveBeenCalledTimes(1));
    });

    it("reports missing information", async () => {
        vi.mocked(client.fetchRobotInformation).mockRejectedValueOnce(new Error("x"));
        vi.mocked(client.fetchRobotProperties).mockRejectedValueOnce(new Error("x"));
        vi.mocked(client.fetchSystemRuntimeInfo).mockRejectedValueOnce(new Error("x"));
        renderWithApi(<SystemInformationPage/>, []);

        expect(await within(tile("Robot")).findByText("No robot information")).toBeInTheDocument();
        expect(await within(tile("Runtime Information")).findByText("No runtime information")).toBeInTheDocument();
    });
});
