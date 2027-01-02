# ReversiNodejs

[![CI](https://github.com/yuta-yoshinaga/reversinodejs/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/yuta-yoshinaga/reversinodejs/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/yuta-yoshinaga/reversinodejs)](https://github.com/yuta-yoshinaga/reversinodejs/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

ブラウザで遊べるリバーシです。ルールの判定と CPU の思考は、Node.js（TypeScript）で書いたサーバーが行います。

**[遊んでみる](https://reversinodejs.onrender.com/)**（しばらくアクセスがないとサーバーが止まるため、最初の表示に時間がかかることがあります。サーバーが止まっても、同じブラウザなら続きから遊べます）

<img src="docs/images/board.png" alt="対局中の画面" width="480">

## できること

- CPU との対戦（弱い・普通・やや強い・強い、先手か後手を選択）と、1 台での二人対戦
- 6×6 から 16×16 までの盤
- 置ける場所と、裏返せる石の数の表示（アシストモード）
- 最後に打った場所の印と、棋譜の表示
- 待った。二人対戦では 1 手、CPU との対戦では自分の番まで戻します
- CPU の強さごとの戦績（待ったを使わず、最後まで打った対局だけを数えます）
- キーボードでの操作。盤の上では矢印キーで動き、Enter で石を置きます
- ゲームの速さと、終了時のアニメーションの切り替え
- 石、マス、枠線の色と、17 種類のテーマの変更

設定と戦績はブラウザに保存されます。色、テーマ、アシスト、速さ、終了時のアニメーションは、対局を続けたまま変えられます。ほかの設定を変えると、新しい対局が始まります（対局中なら、先に確認します）。ページを再読み込みしても、続きから遊べます。

## 動かし方

Node.js が必要です。動作は Node.js 26 で確認しています。

```sh
git clone https://github.com/yuta-yoshinaga/reversinodejs.git
cd reversinodejs
npm ci
npm start
```

<http://localhost:3000/> を開きます。`public/` を読み込むため、リポジトリの直下で実行してください。ポートは `PORT=8080 npm start` のように変えられます。

## 仕組み

ブラウザは、押されたマスの座標をサーバーに送ります。サーバーは石を置けるかを判定し、CPU の手まで進めて、描画の指示を JSON で返します。対局はサーバーのメモリ上のセッションに保存します。サーバーが止まるか、30 分使わずにいてセッションが消えたときは、Cookie に保存した設定と手順から対局を作り直します。

| 場所 | 役割 |
|---|---|
| `src/index.ts` | HTTP サーバーとリクエストの入口 |
| `src/Reversi.ts` | 盤の状態とリバーシのルール |
| `src/ReversiPlay.ts` | 対局の進行と CPU |
| `dist/` | `src/` をコンパイルしたもの。`npm ci` が作り、サーバーはこれを実行します。コミットはしません |
| `public/` | 画面（HTML、CSS、jQuery）。[reversigo](https://github.com/yuta-yoshinaga/reversigo) と共通で、直すときは reversigo 側を直します |

クラスの説明は [API ドキュメント](https://yuta-yoshinaga.github.io/reversinodejs/) で読めます。`develop` にマージするたびに更新されます。

## ほかの版

同じリバーシを、ほかの言語でも作っています。

[Go](https://github.com/yuta-yoshinaga/reversigo) ／ [Rust](https://github.com/yuta-yoshinaga/reversirust) ／ [Zig](https://github.com/yuta-yoshinaga/reversizig) ／ [Kotlin](https://github.com/yuta-yoshinaga/reversikotlin) ／ [Swift](https://github.com/yuta-yoshinaga/reversiswift) ／ [Haskell](https://github.com/yuta-yoshinaga/reversihaskell) ／ [Elixir](https://github.com/yuta-yoshinaga/reversielixir) ／ [Ruby](https://github.com/yuta-yoshinaga/reversiruby) ／ [PHP](https://github.com/yuta-yoshinaga/reversiphp) ／ [Python](https://github.com/yuta-yoshinaga/ReversiPython) ／ [Java](https://github.com/yuta-yoshinaga/reversijava) ／ [Spring Boot](https://github.com/yuta-yoshinaga/reversispring) ／ [ASP.NET Core](https://github.com/yuta-yoshinaga/ReversiAspDotNetCore) ／ [C](https://github.com/yuta-yoshinaga/reversic) ／ [C++](https://github.com/yuta-yoshinaga/reversicplusplus) ／ [D](https://github.com/yuta-yoshinaga/reversid) ／ [Objective-C](https://github.com/yuta-yoshinaga/reversiobjectivec) ／ [COBOL](https://github.com/yuta-yoshinaga/reversicobol)

4 色で遊ぶリバーシもあります。[Java](https://github.com/yuta-yoshinaga/reversi4colorjava) ／ [PHP](https://github.com/yuta-yoshinaga/reversi4colorphp)

PC に入れて遊ぶアプリもあります。

2 色: [Electron（Windows・Mac・Linux）](https://github.com/yuta-yoshinaga/electron_reversi) ／ [WPF（Windows）](https://github.com/yuta-yoshinaga/reversiwpf) ／ [Windows Forms（Windows）](https://github.com/yuta-yoshinaga/reversiform)

4 色: [Electron（Windows・Mac・Linux）](https://github.com/yuta-yoshinaga/electron_reversi4color) ／ [WPF（Windows）](https://github.com/yuta-yoshinaga/reversi4colorwpf) ／ [Windows Forms（Windows）](https://github.com/yuta-yoshinaga/reversi4colorform)

## 開発

| コマンド | 内容 |
|---|---|
| `npm run build` | `src/` から `dist/` を作る。`src/` を変えたら実行します |
| `npm test` | テスト。先に `dist/` を作り直します |
| `npm run lint` | 静的解析 |
| `npm run typecheck` | 型の検査 |
| `npm run docs` | API ドキュメントを `_site/` に作る。先に `npm ci --prefix typedoc` を実行します |

ほかのコマンドと開発の決まりは [CLAUDE.md](CLAUDE.md) にあります。変更は `develop` 向けの Pull Request で送ってください。

`master` にマージすると[本番環境](https://reversinodejs.onrender.com/)に反映され、[Release](https://github.com/yuta-yoshinaga/reversinodejs/releases) も作られます。

## コントリビューション

コントリビューション歓迎です！手順は [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

1. Fork する
2. `develop` からブランチを作る (`git switch -c feat/amazing-feature`)
3. コミットする (`git commit -m 'feat: add amazing feature'`)
4. push する (`git push origin feat/amazing-feature`)
5. `develop` へ Pull Request を送る

## ライセンス

[MIT](LICENSE)
