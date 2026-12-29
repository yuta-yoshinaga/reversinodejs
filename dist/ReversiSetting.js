"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var ReversiSettingWrap;
(function (ReversiSettingWrap) {
    const ReversiConst = require("./ReversiConst");
    module.exports = class ReversiSetting {
        mMode = ReversiConst.DEF_MODE_ONE;
        mType = ReversiConst.DEF_TYPE_HARD;
        mPlayer = ReversiConst.REVERSI_STS_BLACK;
        mAssist = ReversiConst.DEF_ASSIST_ON;
        mGameSpd = ReversiConst.DEF_GAME_SPD_MID;
        mEndAnim = ReversiConst.DEF_END_ANIM_ON;
        mMasuCntMenu = ReversiConst.DEF_MASU_CNT_8;
        mMasuCnt = ReversiConst.DEF_MASU_CNT_8_VAL;
        mPlayCpuInterVal = ReversiConst.DEF_GAME_SPD_MID_VAL2;
        mPlayDrawInterVal = ReversiConst.DEF_GAME_SPD_MID_VAL;
        mEndDrawInterVal = 100;
        mEndInterVal = 500;
        mTheme = "Cerulean";
        mPlayerColor1 = "#000000";
        mPlayerColor2 = "#FFFFFF";
        mBackGroundColor = "#00FF00";
        mBorderColor = "#000000";
        constructor() { }
    };
})(ReversiSettingWrap || (ReversiSettingWrap = {}));
//# sourceMappingURL=ReversiSetting.js.map