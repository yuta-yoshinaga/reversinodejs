"use strict";
class ReversiPlayDelegate {
    impl;
    constructor(impl) {
        this.impl = impl;
    }
    viewMsgDlg(title, msg) {
        return this.impl.viewMsgDlg(title, msg);
    }
    drawSingle(y, x, sts, bk, text) {
        return this.impl.drawSingle(y, x, sts, bk, text);
    }
    curColMsg(text) {
        return this.impl.curColMsg(text);
    }
    curStsMsg(text) {
        return this.impl.curStsMsg(text);
    }
    gameResult(winner, player, level) {
        return this.impl.gameResult(winner, player, level);
    }
    wait(time) {
        return this.impl.wait(time);
    }
}
module.exports = ReversiPlayDelegate;
