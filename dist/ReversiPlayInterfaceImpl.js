"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var ReversiPlayInterfaceImplWrap;
(function (ReversiPlayInterfaceImplWrap) {
    const FuncsJson = require("./FuncsJson");
    module.exports = class ReversiPlayInterfaceImpl {
        constructor() { }
        viewMsgDlg(title, msg) {
            let funcs = new FuncsJson();
            funcs.Function = "ViewMsgDlg";
            funcs.Param1 = title;
            funcs.Param2 = msg;
            return funcs;
        }
        drawSingle(y, x, sts, bk, text) {
            let funcs = new FuncsJson();
            funcs.Function = "DrawSingle";
            funcs.Param1 = String(y);
            funcs.Param2 = String(x);
            funcs.Param3 = String(sts);
            funcs.Param4 = String(bk);
            funcs.Param5 = text;
            return funcs;
        }
        curColMsg(text) {
            let funcs = new FuncsJson();
            funcs.Function = "CurColMsg";
            funcs.Param1 = text;
            return funcs;
        }
        curStsMsg(text) {
            let funcs = new FuncsJson();
            funcs.Function = "CurStsMsg";
            funcs.Param1 = text;
            return funcs;
        }
        gameResult(winner, player, level) {
            let funcs = new FuncsJson();
            funcs.Function = "GameResult";
            funcs.Param1 = String(winner);
            funcs.Param2 = String(player);
            funcs.Param3 = String(level);
            return funcs;
        }
        wait(time) {
            let funcs = new FuncsJson();
            funcs.Function = "Wait";
            funcs.Param1 = String(time);
            return funcs;
        }
    };
})(ReversiPlayInterfaceImplWrap || (ReversiPlayInterfaceImplWrap = {}));
//# sourceMappingURL=ReversiPlayInterfaceImpl.js.map