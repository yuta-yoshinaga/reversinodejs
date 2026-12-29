"use strict";
const ReversiPoint = require("./ReversiPoint");
class ReversiHistory {
    point;
    color;
    constructor() {
        this.point = new ReversiPoint();
        this.reset();
    }
    reset() {
        this.point.x = -1;
        this.point.y = -1;
        this.color = -1;
    }
}
module.exports = ReversiHistory;
