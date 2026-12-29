import ReversiConst = require("./ReversiConst");
import ReversiPlay = require("./ReversiPlay");
import ReversiPoint = require("./ReversiPoint");
import ReversiSetting = require("./ReversiSetting");

/** 項目の並びを表す番号。項目を変えるときは番号も変える */
const FORMAT = "2";
/** 一番長い値より大きい上限。設定と、1 手につき 2 文字 */
const MAX_LENGTH = 64 + 2 * ReversiConst.DEF_MASU_CNT_MAX_VAL * ReversiConst.DEF_MASU_CNT_MAX_VAL;
/** 形式、設定の 7 項目、待ったを使ったか（0 か 1）、手 */
const PATTERN = new RegExp(`^${FORMAT}((?:\\.[0-9]+){7})\\.([01])\\.((?:[0-9a-z]{2})*)$`);

/** 終わっていない対局と、ブラウザに置く Cookie の値との変換。サーバーが止まっても対局を続けるために使う */
const GameCookie = {
  /**
   * 対局を Cookie の値にする。1 手は Y 座標と X 座標で、それぞれ 36 進数の 1 文字
   *
   * @param play - 終わっていない対局
   * @returns 点で区切った値
   */
  encode(play: ReversiPlay): string {
    const { mMode, mType, mPlayer, mAssist, mGameSpd, mEndAnim, mMasuCnt } = play.getetSetting();
    const moves = play.getMoves().map(({ y, x }) => y.toString(36) + x.toString(36)).join("");
    return [FORMAT, mMode, mType, mPlayer, mAssist, mGameSpd, mEndAnim, mMasuCnt, play.isUndone() ? 1 : 0, moves].join(".");
  },

  /**
   * Cookie の値から対局を作り直す。値は書き換えられるので、対局で起こらないものは受け付けない
   *
   * @param value - Cookie の値
   * @returns 作り直した対局。続けられない値なら null
   */
  decode(value: string | undefined): ReversiPlay | null {
    if (value === undefined || value.length > MAX_LENGTH) return null;
    const match = PATTERN.exec(value);
    if (match === null) return null;
    const [Mode, Type, Player, Assist, GameSpd, EndAnim, MasuCnt] = match[1].slice(1).split(".").map(Number);
    const setting = ReversiSetting.fromPara(JSON.stringify({ Mode, Type, Player, Assist, GameSpd, EndAnim, MasuCnt }));
    if (setting === null) return null;
    const points = (match[3].match(/../g) ?? []).map((square) =>
      Object.assign(new ReversiPoint(), { y: parseInt(square[0], 36), x: parseInt(square[1], 36) })
    );
    return ReversiPlay.restore(setting, points, match[2] === "1");
  },
};

export = GameCookie;
