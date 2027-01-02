# ReversiNodejs へのコントリビューション

興味を持っていただき、ありがとうございます。変更を送るときの手順をまとめました。

## 準備

### 必要なもの

- Node.js (`.node-version` の版)
- ほかの道具と版は [CLAUDE.md](CLAUDE.md) を見てください

### セットアップ

書き込み権限がない場合は、先に GitHub で Fork し、URL を自分のものに替えてください。

```sh
git clone https://github.com/yuta-yoshinaga/reversinodejs.git
cd reversinodejs
npm ci
```

## 進め方

### 1. Issue を確認する

- [Issue](https://github.com/yuta-yoshinaga/reversinodejs/issues) を見て、取り組みたいものがあればコメントしてください
- 新しい機能や不具合の修正を提案するときは、先に Issue を作ってください

### 2. ブランチを作る

`develop` から作ります。名前は `feat/new-theme`、`fix/undo-bug`、`docs/update-readme` のように、種類と内容で付けます。

```sh
git switch develop
git pull
git switch -c feat/new-theme
```

### 3. テストを先に書く

1. 失敗するテストを書く
2. テストが通る最小限のコードを書く
3. テストが通るまま、コードを整理する

### 4. コミットの前に確かめる

```sh
npm run lint
npm run typecheck
npm run coverage  # テストも実行します
```

### 5. コミットする

[Conventional Commits](https://www.conventionalcommits.org/ja/v1.0.0/) の形で、英語で短く書きます。例: `fix: keep the last move after undo`

リリースの版はコミットの種類から決まります。互換性がなくなる変更には `!` を付けてください。

### 6. Pull Request を送る

- 送り先は `develop` です
- 関連する Issue があれば、本文に `Closes #123` と書いてください
- CI がすべて通ることを確かめてください。マージは管理者が行います

## 変えるときの注意

- 構成と開発の決まりは [CLAUDE.md](CLAUDE.md) にあります
- `dist/` はコミットしないでください
- 画面は [reversigo](https://github.com/yuta-yoshinaga/reversigo) のコピーです。画面を直すときは reversigo に送ってください
- `.claude/hooks/shared-hooks.manifest` にあるファイルは [repo-standards](https://github.com/yuta-yoshinaga/repo-standards) のコピーです。直すときは repo-standards に送ってください

## 質問と脆弱性の報告

質問は Issue でお気軽にどうぞ。脆弱性は Issue に書かず、[SECURITY.md](SECURITY.md) の方法で知らせてください。
