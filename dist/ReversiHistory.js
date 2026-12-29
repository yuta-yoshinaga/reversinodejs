"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var ReversiHistoryWrap;
(function (ReversiHistoryWrap) {
    const ReversiPoint = require("./ReversiPoint");
    module.exports = class ReversiHistory {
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
    };
})(ReversiHistoryWrap || (ReversiHistoryWrap = {}));
//# sourceMappingURL=ReversiHistory.js.map