const express = require("express");
const fs = require("fs");
const path = require("path");

const mountNextFrontend = require("./mountNextFrontend");

/**
 * Serves the classic UI at / and /classic/, the new UI at /next/ and redirects the document at /
 * to /next/ if the new UI is the selected default and actually present.
 *
 * @param {import("express").Application} app
 * @param {object} options
 * @param {string} options.classicBuildDir
 * @param {string} options.nextBuildDir
 * @param {() => string} options.getDefaultUi
 * @returns {void}
 */
module.exports = function mountFrontends(app, {classicBuildDir, nextBuildDir, getDefaultUi}) {
    const classicIndexPath = path.join(classicBuildDir, "index.html");
    const nextIndexPath = path.join(nextBuildDir, "index.html");

    app.get(["/", "/index.html"], (req, res, next) => {
        if (getDefaultUi() === "glass" && fs.existsSync(nextIndexPath)) {
            res.set("Cache-Control", "no-store");
            res.redirect(302, "/next/");
        } else {
            next();
        }
    });

    // The base href makes the relative asset, API and link URLs of the classic build resolve against /
    app.get("/classic/", (req, res, next) => {
        fs.readFile(classicIndexPath, "utf-8", (err, html) => {
            if (err) {
                next();
            } else {
                res.type("html").send(html.replace(/<head[^>]*>/i, match => {
                    return `${match}<base href="/">`;
                }));
            }
        });
    });

    mountNextFrontend(app, nextBuildDir);
    app.use(express.static(classicBuildDir));
};
