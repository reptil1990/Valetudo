const express = require("express");
const fs = require("fs");
const nestedProperty = require("nested-property");
const RateLimit = require("express-rate-limit");

const capabilities = require("../core/capabilities");
const Logger = require("../Logger");
const Tools = require("../utils/Tools");
const {SSEHub, SSEMiddleware} = require("./middlewares/sse");

class ValetudoRouter {
    /**
     *
     * @param {object} options
     * @param {import("../Configuration")} options.config
     * @param {import("../core/ValetudoRobot")} options.robot
     * @param {*} options.validator
     */
    constructor(options) {
        this.router = express.Router({mergeParams: true});

        this.config = options.config;
        this.robot = options.robot;
        this.validator = options.validator;

        this.limiter = RateLimit.rateLimit({
            windowMs: 30*1000,
            max: 30,
            keyGenerator: () => "global"
        });

        this.initRoutes();
        this.initSSE();
    }


    initRoutes() {
        this.router.get("/", (req, res) => {
            res.json({
                embedded: this.config.get("embedded"),
                systemId: Tools.GET_HUMAN_READABLE_SYSTEM_ID(),
                welcomeDialogDismissed: this.config.get("oobe").welcomeDialogDismissed
            });
        });

        this.router.put("/action", this.validator, (req, res) => {
            try {
                switch (req.body.action) {
                    case "dismissWelcomeDialog": {
                        const currentConf = this.config.get("oobe");

                        if (currentConf.welcomeDialogDismissed !== true) {
                            this.config.set("oobe", {...currentConf, welcomeDialogDismissed: true});
                        }
                        break;
                    }
                    case "restoreDefaultConfiguration": {
                        if (this.config.get("embedded") === true) {
                            this.config.reset();
                        } else {
                            // noinspection ExceptionCaughtLocallyJS
                            throw new Error("Refusing to restore config to defaults as we're not embedded.");
                        }

                        break;
                    }
                    default:
                        // noinspection ExceptionCaughtLocallyJS
                        throw new Error("Invalid action");
                }

                res.sendStatus(200);
            } catch (err) {
                Logger.warn(`${this.constructor.name}: Error while handling route "${req.path}"`, {
                    body: req.body,
                    message: err.message
                });

                res.status(500).json(err.message);
            }
        });

        this.router.get("/version", (req, res) => {
            res.json({
                release: Tools.GET_VALETUDO_VERSION(),
                commit: Tools.GET_COMMIT_ID()
            });
        });

        this.router.get("/log/content", this.limiter, (req, res) => {
            if (fs.existsSync(Logger.getLogFilePath())) {
                res.sendFile(Logger.getLogFilePath());
            } else {
                res.send("\n");
            }
        });


        const LogLevels = Object.keys(Logger.getProperties().LogLevels);
        this.router.get("/log/level", (req, res) => {
            res.json({
                current: Logger.getLogLevel(),
                presets: LogLevels
            });
        });

        this.router.put("/log/level", this.validator, (req, res) => {
            if (typeof req.body.level === "string") {
                Logger.setLogLevel(req.body.level);

                res.sendStatus(200);
            } else {
                res.sendStatus(400);
            }

        });

        this.router.get("/config/interfaces/mqtt", (req, res) => {
            let mqttConfig = structuredClone(this.config.get("mqtt"));

            MQTT_CONFIG_PRIVATE_PATHS.forEach(path => {
                if (nestedProperty.get(mqttConfig, path)) {
                    nestedProperty.set(mqttConfig, path, MAGIC_PRIVACY_STRING);
                }
            });

            res.json(mqttConfig);
        });

        this.router.put("/config/interfaces/mqtt", this.validator, (req, res) => {
            let mqttConfig = ValetudoRouter.MAP_MQTT_CONFIG(req.body);
            let oldConfig = this.config.get("mqtt");


            MQTT_CONFIG_PRIVATE_PATHS.forEach(path => {
                if (nestedProperty.get(mqttConfig, path) === MAGIC_PRIVACY_STRING) {
                    nestedProperty.set(mqttConfig, path, nestedProperty.get(oldConfig, path));
                }
            });

            this.config.set("mqtt", mqttConfig);

            res.sendStatus(200);
        });

        this.router.get("/config/interfaces/http/auth/basic", (req, res) => {
            res.json({...this.config.get("webserver").basicAuth, password: ""});
        });

        this.router.put("/config/interfaces/http/auth/basic", this.validator, (req, res) => {
            if (
                typeof req.body.enabled === "boolean" &&
                typeof req.body.username === "string" &&
                typeof req.body.password === "string"
            ) {
                const webserverConfig = this.config.get("webserver");

                const options = {
                    enabled: req.body.enabled,
                    username: req.body.username,
                    password: req.body.password
                };


                if (!options.password && (webserverConfig.basicAuth.enabled === false && options.enabled === true)) {
                    res.sendStatus(400);
                } else {
                    webserverConfig.basicAuth = options;

                    this.config.set("webserver", webserverConfig);
                    res.sendStatus(200);
                }
            } else {
                res.sendStatus(400);
            }
        });

        this.router.get("/config/interfaces/http/ui", (req, res) => {
            res.json({
                defaultUi: this.config.get("webserver").defaultUi === "glass" ? "glass" : "classic"
            });
        });

        this.router.put("/config/interfaces/http/ui", this.validator, (req, res) => {
            if (DEFAULT_UIS.includes(req.body.defaultUi)) {
                this.config.set("webserver", {...this.config.get("webserver"), defaultUi: req.body.defaultUi});

                res.sendStatus(200);
            } else {
                res.sendStatus(400);
            }
        });

        this.router.get("/config/customizations/map/glass_lines", (req, res) => {
            res.json({
                lines: this.config.get("valetudo").customizations.glassLines ?? []
            });
        });

        this.router.put("/config/customizations/map/glass_lines", this.validator, (req, res) => {
            if (ValetudoRouter.IS_VALID_GLASS_LINES(req.body.lines)) {
                const valetudoConfig = this.config.get("valetudo");
                valetudoConfig.customizations.glassLines = req.body.lines.map(l => {
                    return {x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2};
                });
                this.config.set("valetudo", valetudoConfig);
                this.robot.refreshMapFilter();

                res.sendStatus(200);
            } else {
                res.sendStatus(400);
            }
        });

        this.router.get("/config/customizations/map", (req, res) => {
            res.json({
                segmentColors: this.config.get("valetudo").customizations.segmentColors
            });
        });

        this.router.put("/config/customizations/map", this.validator, (req, res) => {
            if (ValetudoRouter.IS_VALID_SEGMENT_COLORS(req.body.segmentColors)) {
                const valetudoConfig = this.config.get("valetudo");
                valetudoConfig.customizations.segmentColors = req.body.segmentColors;
                this.config.set("valetudo", valetudoConfig);

                res.sendStatus(200);
            } else {
                res.sendStatus(400);
            }
        });

        this.router.get("/config/customizations", (req, res) => {
            const valetudoConfig = this.config.get("valetudo");

            res.json(valetudoConfig.customizations);
        });

        this.router.put("/config/customizations", this.validator, (req, res) => {
            if (typeof req.body.friendlyName === "string") {
                const valetudoConfig = this.config.get("valetudo");
                valetudoConfig.customizations.friendlyName = req.body.friendlyName;
                this.config.set("valetudo", valetudoConfig);

                res.sendStatus(200);
            } else {
                res.sendStatus(400);
            }
        });

        this.router.get("/config/duststreaming", (req, res) => {
            res.json(this.config.get("duststreaming"));
        });

        this.router.put("/config/duststreaming", this.validator, async (req, res) => {
            if (typeof req.body.enabled === "boolean") {
                this.config.set(
                    "duststreaming",
                    Object.assign({}, this.config.get("duststreaming"), {enabled: req.body.enabled})
                );

                if (req.body.enabled === false) {
                    const capability = this.robot.capabilities[capabilities.DuststreamingCapability.TYPE];

                    if (capability) {
                        await capability.selfDestruct();
                    }
                }

                res.sendStatus(200);
            } else {
                res.sendStatus(400);
            }
        });
    }

    initSSE() {
        this.sseHubs = {
            log: new SSEHub({name: "Log"}),
        };
        const LogMessageEventType = Logger.getProperties().EVENTS.LogMessage;

        Logger.onLogMessage((line) => {
            /**
             * To be parsed correctly, one line needs to be one sse event.
             *
             * While the sseHub could handle this, it only is an issue when sending logs.
             * Everything else using SSE in valetudo is a single-line string
             *
             * To not waste CPU cycles for nothing, we therefore do the splitting here
             */
            line.split("\n").forEach(actualLine => {
                this.sseHubs.log.event(
                    LogMessageEventType,
                    actualLine
                );
            });
        });

        this.router.get(
            "/log/content/sse",
            SSEMiddleware({
                hub: this.sseHubs.log,
                keepAliveInterval: 5000,
                maxClients: 5
            }),
            (req, res) => {
                //Intentional, as the response will be handled by the SSEMiddleware
            }
        );
    }

    getRouter() {
        return this.router;
    }

    shutdown() {
        Object.values(this.sseHubs).forEach(hub => {
            hub.shutdown();
        });
    }

    static MAP_MQTT_CONFIG(obj) {
        return {
            enabled: obj.enabled,
            connection: {
                host: obj.connection.host,
                port: obj.connection.port,
                tls: {
                    enabled: obj.connection.tls.enabled,
                    ca: obj.connection.tls.ca,
                    ignoreCertificateErrors: obj.connection.tls.ignoreCertificateErrors
                },
                authentication: {
                    credentials: {
                        enabled: obj.connection.authentication.credentials.enabled,
                        username: obj.connection.authentication.credentials.username,
                        password: obj.connection.authentication.credentials.password
                    },
                    clientCertificate: {
                        enabled: obj.connection.authentication.clientCertificate.enabled,
                        certificate: obj.connection.authentication.clientCertificate.certificate,
                        key: obj.connection.authentication.clientCertificate.key
                    }
                }
            },
            identity: {
                identifier: obj.identity.identifier
            },
            customizations: {
                topicPrefix: obj.customizations.topicPrefix
            },
            optionalExposedCapabilities: Array.isArray(obj.optionalExposedCapabilities) ? [...new Set(obj.optionalExposedCapabilities)] : []
        };
    }

    static IS_VALID_GLASS_LINES(lines) {
        return (
            Array.isArray(lines) &&
            lines.length <= MAX_GLASS_LINES &&
            lines.every(line => {
                return (
                    line !== null &&
                    typeof line === "object" &&
                    ["x1", "y1", "x2", "y2"].every(key => {
                        return Number.isInteger(line[key]) && line[key] >= 0 && line[key] <= MAX_GLASS_LINE_COORDINATE;
                    })
                );
            })
        );
    }

    static IS_VALID_SEGMENT_COLORS(segmentColors) {
        return (
            segmentColors !== null &&
            typeof segmentColors === "object" &&
            !Array.isArray(segmentColors) &&
            Object.keys(segmentColors).length <= MAX_SEGMENT_COLORS &&
            Object.values(segmentColors).every(color => {
                return typeof color === "string" && SEGMENT_COLOR_REGEX.test(color);
            })
        );
    }
}

const DEFAULT_UIS = ["classic", "glass"];
const MAX_SEGMENT_COLORS = 200;
const MAX_GLASS_LINES = 20;
const MAX_GLASS_LINE_COORDINATE = 100000;
const SEGMENT_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const MAGIC_PRIVACY_STRING = "<redacted>";
const MQTT_CONFIG_PRIVATE_PATHS = [
    "connection.authentication.credentials.username",
    "connection.authentication.credentials.password",
    "connection.authentication.clientCertificate.certificate",
    "connection.authentication.clientCertificate.key"
];

module.exports = ValetudoRouter;
