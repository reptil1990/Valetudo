const ContainerEntity = require("../ContainerEntity");

/**
 * This represents the state of a robot
 *
 * The Robots state is mostly defined through its attributes.
 * Attributes can be added/updated or removed.
 */
class RobotState extends ContainerEntity {
    /**
     *
     * @param {object} options
     * @param {import("../map/ValetudoMap")} options.map
     * @param {Array<import("./attributes/StateAttribute")>} [options.attributes]
     * @param {object} [options.metaData]
     */
    constructor(options) {
        super(options);

        this.map = options.map;

        this.metaData.version = 1;
    }

    /**
     * The map as it is handed out. Until the next applyMapFilter() call this is the map that was assigned last.
     *
     * @returns {import("../map/ValetudoMap")}
     */
    get map() {
        return this.filteredMap;
    }

    /**
     * @param {import("../map/ValetudoMap")} map
     */
    set map(map) {
        this.unfilteredMap = map;
        this.filteredMap = map;
    }

    /**
     * @param {(map: import("../map/ValetudoMap")) => import("../map/ValetudoMap")} filter
     */
    applyMapFilter(filter) {
        this.filteredMap = filter(this.unfilteredMap);
    }

    toJSON() {
        const json = super.toJSON();
        json.map = this.map;

        return json;
    }
}

module.exports = RobotState;
