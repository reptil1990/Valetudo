const express = require("express");

/**
 * Serves the new frontend build under /next.
 * express.static redirects /next to /next/ and simply falls through if buildDir does not exist.
 *
 * @param {import("express").Application} app
 * @param {string} buildDir
 * @returns {void}
 */
module.exports = function mountNextFrontend(app, buildDir) {
    app.use("/next", express.static(buildDir));
};
