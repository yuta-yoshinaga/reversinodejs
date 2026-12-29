// The numbers that the page and the server use for stones and settings.
var REVERSI_STS_NONE = 0;
var REVERSI_STS_BLACK = 1;
var REVERSI_STS_WHITE = 2;
var DEF_MODE_ONE = 0; // one player against the CPU
var DEF_MODE_TWO = 1; // two players
var DEF_TYPE_EASY = 0;
var DEF_TYPE_NOR = 1;
var DEF_TYPE_HARD = 2;
var DEF_ASSIST_OFF = 0;
var DEF_ASSIST_ON = 1;
var DEF_GAME_SPD_FAST = 0;
var DEF_GAME_SPD_MID = 1;
var DEF_GAME_SPD_SLOW = 2;
// PlayDrawInterVal for each game speed, in milliseconds.
var DEF_GAME_SPD_FAST_VAL = 0;
var DEF_GAME_SPD_MID_VAL = 50;
var DEF_GAME_SPD_SLOW_VAL = 100;
// PlayCpuInterVal for each game speed, in milliseconds.
var DEF_GAME_SPD_FAST_VAL2 = 0;
var DEF_GAME_SPD_MID_VAL2 = 500;
var DEF_GAME_SPD_SLOW_VAL2 = 1000;
// The longest time for sorting the stones after the end at each game speed, in milliseconds.
var DEF_GAME_SPD_FAST_END = 1000;
var DEF_GAME_SPD_MID_END = 3000;
var DEF_GAME_SPD_SLOW_END = 6000;
var DEF_END_ANIM_OFF = 0;
var DEF_END_ANIM_ON = 1;
// The position of each board size in the menu.
var DEF_MASU_CNT_6 = 0;
var DEF_MASU_CNT_8 = 1;
var DEF_MASU_CNT_10 = 2;
var DEF_MASU_CNT_12 = 3;
var DEF_MASU_CNT_14 = 4;
var DEF_MASU_CNT_16 = 5;
// The number of squares on each side for each board size.
var DEF_MASU_CNT_6_VAL = 6;
var DEF_MASU_CNT_8_VAL = 8;
var DEF_MASU_CNT_10_VAL = 10;
var DEF_MASU_CNT_12_VAL = 12;
var DEF_MASU_CNT_14_VAL = 14;
var DEF_MASU_CNT_16_VAL = 16;

// ReversiSetting holds the default settings. docs/page-server-contract.md
// describes the fields.
var ReversiSetting = (function() {
    function ReversiSetting() {
        this.Mode = DEF_MODE_ONE;
        this.Type = DEF_TYPE_NOR;
        this.Player = REVERSI_STS_BLACK;
        this.Assist = DEF_ASSIST_ON;
        this.GameSpd = DEF_GAME_SPD_MID;
        this.EndAnim = DEF_END_ANIM_ON;
        this.MasuCntMenu = DEF_MASU_CNT_8;
        this.MasuCnt = DEF_MASU_CNT_8_VAL;
        this.PlayCpuInterVal = DEF_GAME_SPD_MID_VAL2;
        this.PlayDrawInterVal = DEF_GAME_SPD_MID_VAL;
        this.EndDrawInterVal = Math.floor(DEF_GAME_SPD_MID_END / (DEF_MASU_CNT_8_VAL * DEF_MASU_CNT_8_VAL));
        this.EndInterVal = 500;
        this.Theme = 'Cerulean';
        this.PlayerColor1 = '#000000';
        this.PlayerColor2 = '#ffffff';
        this.BackGroundColor = '#00ff00';
        this.BorderColor = '#000000';
    }
    return ReversiSetting;
}());
