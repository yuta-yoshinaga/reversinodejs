import ReversiConst = require("./ReversiConst");
import ReversiPoint = require("./ReversiPoint");

/** 探索時に使うマスと評価値 */
interface SearchSquare {
  /** 枠付き盤のインデックス */
  at: number;
  /** マスの位置による評価値 */
  value: number;
  /** 隣接する隅のインデックス。隅がない場合は 0 */
  corner: number;
}

/** 1 手の探索で使う、対局状態を保持しない先読み探索 */
class ReversiSearch {
  /** 探索盤のマス。盤の外側は -1 */
  private board: number[];
  /** 8 方向の探索幅 */
  private directions: number[];
  /** 評価値の高い順に並べた盤上のマス */
  private squares: SearchSquare[];
  /** 着手で裏返したマスの履歴 */
  private flipped: number[];
  /** 残りの探索予算 */
  private budget: number;
  /** 盤の縦横サイズ */
  private size: number;
  /** 予算を使い切ったか */
  private exhausted: boolean;

  /** 探索用に枠付き盤の写しを作る
   * @param board - 行ごとの石を並べた盤
   * @param size - 盤の縦横のマス数
   * @param budget - 探索に使う作業量
   */
  public constructor(board: number[], size: number, budget: number) {
    const width = size + 2;
    this.board = new Array(width * width).fill(-1);
    this.directions = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
    this.squares = [];
    this.flipped = [];
    this.budget = budget;
    this.size = size;
    this.exhausted = false;
    for (let i = 0; i < board.length; i++) {
      const y = Math.floor(i / size);
      const x = i % size;
      this.board[this.at(y, x, size)] = board[i];
      const square = this.square(y, x, size);
      let j = this.squares.length;
      this.squares.push(square);
      while (j > 0 && this.squares[j - 1].value < square.value) {
        this.squares[j] = this.squares[j - 1];
        j--;
      }
      this.squares[j] = square;
    }
  }

  /** CPU のこの返答内における着手番号に応じた予算を返す
   * @param move - 0 から始まる着手番号
   * @returns 着手に使う予算
   */
  public static cpuBudget(move: number): number {
    return move >= 31 ? 0 : 300000 >> Math.max(0, move);
  }

  /** レベルに応じた 1 手分の探索予算を返す
   * @param level - CPU のレベル
   * @param size - 盤の縦横のマス数
   * @param budget - 通常の探索予算
   * @returns レベルに応じた探索予算
   */
  public static levelBudget(level: number, size: number, budget: number): number {
    return level === ReversiConst.DEF_TYPE_FAIR ? Math.min(budget, 100 * size * size) : budget;
  }

  /** 最良の手を探索し、同じ評価の手を入力順で返す
   * @param moves - ルールで許された着手
   * @param color - 着手する色
   * @returns 最良評価の着手
   */
  public best(moves: ReversiPoint[], color: number): ReversiPoint[] {
    let empty = 0;
    for (let i = 0; i < this.board.length; i++) if (this.board[i] === ReversiConst.REVERSI_STS_NONE) empty++;
    const count = moves.length;
    let order = new Array<number>(count);
    let nextOrder = new Array<number>(count);
    let best = new Array<number>(count);
    const candidates = new Array<number>(count);
    let equalCount = 0;
    for (let i = 0; i < count; i++) order[i] = i;
    let bestCount = 0;
    for (let depth = 0; depth < empty; depth++) {
      equalCount = 0;
      let value = -1073741824;
      for (let oi = 0; oi < count; oi++) {
        const index = order[oi];
        const at = this.at(moves[index].y, moves[index].x, this.size);
        const mark = this.flipped.length;
        this.play(at, color);
        const v = -this.search(this.opponent(color), depth, -1073741824, -(value - 1));
        this.undo(at, color, mark);
        if (this.exhausted && depth > 0) return this.points(moves, best, bestCount);
        if (v > value) {
          value = v;
          equalCount = 0;
        }
        if (v === value) candidates[equalCount++] = index;
      }
      bestCount = equalCount;
      for (let i = 0; i < bestCount; i++) best[i] = candidates[i];
      let out = 0;
      for (let i = 0; i < bestCount; i++) nextOrder[out++] = candidates[i];
      for (let i = 0; i < count; i++) {
        let selected = false;
        for (let j = 0; j < bestCount; j++) if (order[i] === candidates[j]) { selected = true; break; }
        if (!selected) nextOrder[out++] = order[i];
      }
      const previous = order;
      order = nextOrder;
      nextOrder = previous;
      if (this.exhausted) break;
    }
    return this.points(moves, best, bestCount);
  }

  /** 着手番号の配列を呼び出し元が保持できる座標配列にする
   * @param moves - 入力の着手
   * @param indexes - 返す着手番号
   * @param count - 返す着手数
   * @returns 新しい座標配列
   */
  private points(moves: ReversiPoint[], indexes: number[], count: number): ReversiPoint[] {
    const result = new Array<ReversiPoint>(count);
    for (let i = 0; i < count; i++) result[i] = moves[indexes[i]];
    return result;
  }

  /** 座標を枠付き盤のインデックスに変換する
   * @param y - 行
   * @param x - 列
   * @param size - 盤の縦横サイズ
   * @returns 枠付き盤のインデックス
   */
  private at(y: number, x: number, size: number): number { return (y + 1) * (size + 2) + x + 1; }

  /** マスの位置と隅との関係から評価用情報を作る
   * @param y - 行
   * @param x - 列
   * @param size - 盤の縦横サイズ
   * @returns マスの評価情報
   */
  private square(y: number, x: number, size: number): SearchSquare {
    const dy = Math.min(y, size - 1 - y);
    const dx = Math.min(x, size - 1 - x);
    const near = Math.min(dy, dx);
    const far = Math.max(dy, dx);
    let value: number;
    let corner = 0;
    if (far === 0) value = 100;
    else if (far === 1) {
      value = near === 1 ? -50 : -25;
      const cy = y > dy ? size - 1 : 0;
      const cx = x > dx ? size - 1 : 0;
      corner = this.at(cy, cx, size);
    } else if (near === 0) value = 8;
    else if (near === 1) value = -2;
    else value = 1;
    return { at: this.at(y, x, size), value, corner };
  }

  /** color の評価値を返すアルファベータ探索
   * @param color - 次に着手する色
   * @param depth - 残りの探索深さ
   * @param alpha - 探索窓の下限
   * @param beta - 探索窓の上限
   * @returns 盤面の評価値
   */
  private search(color: number, depth: number, alpha: number, beta: number): number {
    if (depth === 0) return this.estimate(color);
    this.spend();
    if (this.exhausted) return 0;
    let value = -1073741824;
    let moved = false;
    for (let si = 0; si < this.squares.length; si++) {
      const square = this.squares[si];
      const mark = this.flipped.length;
      if (this.board[square.at] !== 0 || !this.play(square.at, color)) continue;
      moved = true;
      value = Math.max(value, -this.search(this.opponent(color), depth - 1, -beta, -alpha));
      this.undo(square.at, color, mark);
      if (this.exhausted) return 0;
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    if (moved) return value;
    if (this.canMove(this.opponent(color))) return -this.search(this.opponent(color), depth, -beta, -alpha);
    return this.stones(color) * 100000;
  }

  /** 予算から探索盤 1 面分の作業量を差し引く
   * @returns なし
   */
  private spend(): void { this.budget -= this.squares.length; this.exhausted = this.exhausted || this.budget < 0; }

  /** マス評価と合法手数から盤面を評価する
   * @param color - 評価する色
   * @returns 盤面の評価値
   */
  private estimate(color: number): number {
    this.spend();
    let value = 0;
    let own = 0;
    let other = 0;
    for (let si = 0; si < this.squares.length; si++) {
      const square = this.squares[si];
      switch (this.board[square.at]) {
        case 0: if (this.legal(square.at, color)) own++; if (this.legal(square.at, this.opponent(color))) other++; break;
        case color: value += this.value(square); break;
        default: value -= this.value(square);
      }
    }
    if (own === 0 && other === 0) return this.stones(color) * 100000;
    return value + 6 * (own - other);
  }

  /** 隅を取った後の隣接マスの評価を補正する
   * @param square - 評価するマス
   * @returns 補正後のマス評価
   */
  private value(square: SearchSquare): number { return square.corner !== 0 && this.board[square.corner] !== 0 ? 8 : square.value; }

  /** color の石数から相手との差を数える
   * @param color - 数える色
   * @returns color の石数から相手の石数を引いた値
   */
  private stones(color: number): number {
    let difference = 0;
    for (let i = 0; i < this.squares.length; i++) {
      const stone = this.board[this.squares[i].at];
      if (stone !== 0) difference += stone === color ? 1 : -1;
    }
    return difference;
  }

  /** color が置けるマスがあるか調べる
   * @param color - 調べる色
   * @returns 合法手があれば true
   */
  private canMove(color: number): boolean {
    for (let i = 0; i < this.squares.length; i++) if (this.board[this.squares[i].at] === 0 && this.legal(this.squares[i].at, color)) return true;
    return false;
  }

  /** 指定マスが color の合法手か調べる
   * @param at - 枠付き盤のインデックス
   * @param color - 着手する色
   * @returns 石を裏返せる場合 true
   */
  private legal(at: number, color: number): boolean {
    const other = this.opponent(color);
    for (let d = 0; d < 8; d++) {
      let i = at + this.directions[d];
      if (this.board[i] !== other) continue;
      while (this.board[i] === other) i += this.directions[d];
      if (this.board[i] === color) return true;
    }
    return false;
  }

  /** 指定マスに着手し、裏返した石を履歴へ記録する
   * @param at - 枠付き盤のインデックス
   * @param color - 着手する色
   * @returns 裏返した石があれば true
   */
  private play(at: number, color: number): boolean {
    const other = this.opponent(color);
    const mark = this.flipped.length;
    for (let d = 0; d < 8; d++) {
      const step = this.directions[d];
      let i = at + step;
      while (this.board[i] === other) i += step;
      if (this.board[i] !== color) continue;
      for (i -= step; i !== at; i -= step) { this.board[i] = color; this.flipped.push(i); }
    }
    if (this.flipped.length === mark) return false;
    this.board[at] = color;
    return true;
  }

  /** 着手と裏返した石を元に戻す
   * @param at - 枠付き盤のインデックス
   * @param color - 着手した色
   * @param mark - 着手前の裏返し履歴の長さ
   * @returns なし
   */
  private undo(at: number, color: number, mark: number): void {
    for (let i = mark; i < this.flipped.length; i++) this.board[this.flipped[i]] = this.opponent(color);
    this.flipped.length = mark;
    this.board[at] = 0;
  }

  /** 相手の色を返す
   * @param color - 石の色
   * @returns 相手の色
   */
  private opponent(color: number): number { return color === ReversiConst.REVERSI_STS_BLACK ? ReversiConst.REVERSI_STS_WHITE : ReversiConst.REVERSI_STS_BLACK; }
}

export = ReversiSearch;
