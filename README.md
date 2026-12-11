# Han Lookup

漢字を 1 文字（または漢字を含む語句・文章）入力すると、Unicode® **Unihan Database** に登録されている
すべての言語の読み（日本語 音訓・韓国語・ベトナム語 漢越音・普通話・広東語・唐代中古音 ほか）と
基本情報を 1 文字ごとのカードで一覧比較できる、サーバー不要の静的 Web アプリです。

```
漢  U+6F22   14 画 · 部首 85.11
    the Chinese people, Chinese language
    日本語（音読み）   KAN          韓国語（ハングル） 한
    日本語（訓読み）   KARA         韓国語（ローマ字） HAN
    日本語（かな表記） カン タン から  ベトナム語（漢越音） hán
    普通話（ピンイン） hàn          広東語（粤拼）      hon3
    唐代中古音        ★ xɑ̀n
```

## ファイル構成

| ファイル | 役割 |
| --- | --- |
| `build_data.py` | Unihan.zip を自動ダウンロードし、読みフィールドだけを抽出して JSON 化する前処理スクリプト（標準ライブラリのみ） |
| `index.html` | ページ構造 |
| `style.css` | スタイル（ライト / ダーク、レスポンシブ、印刷対応） |
| `app.js` | データ読み込み・検索・描画・コピー・URL クエリ連携（Vanilla JS） |
| `unihan_readings.json` | **生成物**。全漢字の読みデータ（約 7 MB、65,000 字強） |
| `unihan_sample.json` | **生成物**。動作確認用の 5 文字（漢 字 学 越 日）だけのミニ JSON |

`unihan_readings.json` が無い場合、`app.js` は `unihan_sample.json` → 内蔵サンプルデータの順に
フォールバックするので、ダウンロード前でも UI の動作確認ができます。

## 1. データの生成

Python 3.8 以降が必要です（追加パッケージ不要）。

```bash
python build_data.py
```

実行すると以下を行います。

1. `https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip`（約 8 MB）を `./cache/` にダウンロード
2. zip 内の `Unihan_Readings.txt` / `Unihan_IRGSources.txt` / `Unihan_DictionaryLikeData.txt` を解析
3. `unihan_readings.json` と `unihan_sample.json` をカレントディレクトリに出力

主なオプション:

| オプション | 説明 |
| --- | --- |
| `--zip PATH` | 既にダウンロード済みの Unihan.zip を使う（再ダウンロードしない） |
| `--out DIR` | 出力先ディレクトリ（既定: カレント） |
| `--cache DIR` | zip の保存先（既定: `./cache`） |
| `--no-definition` | `kDefinition` を省いてサイズを約 4 割削減 |
| `--pretty` | 全データ JSON も整形出力する（デバッグ用。サイズは倍増） |
| `--sample-chars 文字列` | サンプル JSON に含める文字を変更 |

### 抽出フィールドと JSON キーの対応

| JSON キー | Unihan フィールド | 内容 |
| --- | --- | --- |
| `def` | kDefinition | 英語定義 |
| `jon` / `jkun` | kJapaneseOn / kJapaneseKun | 日本語 音読み / 訓読み（ローマ字） |
| `ja` | kJapanese | 日本語 かな表記（Unicode 15.1 以降） |
| `koh` / `ko` | kHangul / kKorean | 韓国語 ハングル / Yale ローマ字 |
| `vi` | kVietnamese | ベトナム語 漢越音（chữ Quốc ngữ） |
| `zh` | kMandarin | 普通話 ピンイン |
| `yue` | kCantonese | 広東語 粤拼（Jyutping） |
| `tang` | kTang | 唐代中古音（`*` は唐詩頻出字。UI では ★ 表示） |
| `hyp` / `xhc` / `tghz` | kHanyuPinyin / kXHC1983 / kTGHZ2013 | 各辞書のピンイン（辞書位置番号は除去済み） |
| `pinlu` | kHanyuPinlu | 現代漢語頻率詞典のピンインと出現頻度 `yī(32747)` |
| `smszd` | kSMSZD2012 | 商務新字典 2012（`粵` 広東語 / `普` 普通話） |
| `strokes` / `rs` | kTotalStrokes / kRSUnicode | 総画数 / 部首番号.残り画数 |
| `freq` / `grade` | kFrequency / kGradeLevel | 使用頻度ランク / 香港小学校学年 |

出力 JSON の `meta.fields` にも同じ対応表が入っています。

> **注意:** Unihan には閩南語（台湾語）や呉語（上海語）の専用フィールドはありません。
> これらを表示したい場合は別データソースを `chars[文字]` にマージしてください（キーを追加し、
> `app.js` の `FIELDS` 配列に 1 行加えるだけで表示されます）。

## 2. ローカルで動かす

`fetch()` で JSON を読むため、`index.html` を直接ダブルクリック（`file://`）すると
ブラウザの制限で全データは読めず、内蔵サンプルで動作します。簡易サーバーを立ててください。

```bash
# Python
python -m http.server 8000
# → http://localhost:8000/

# Node.js
npx serve .
```

### 使い方

- 検索欄に「漢字」「越南」「日本語」など自由に入力。漢字以外の文字は自動でスキップされます。
- **サンプルで試す** ボタンでサンプル語句を順に表示。
- 各読みのチップ、または行末のコピーアイコンでクリップボードにコピー（「Copied!」表示）。
  カード右上のアイコンはその漢字の全読みをテキストでまとめてコピーします。
- URL は `?q=漢字` の形で自動更新されるので、そのまま共有・ブックマークできます。
- 右上のボタンでライト / ダークを切り替え（OS 設定に追従。選択は `localStorage` に保存）。
- キーボード: `/` で検索欄にフォーカス、`Esc` で入力クリア。

## 3. 無料で公開する

いずれも「静的ファイルをそのまま配信する」だけなのでビルド設定は不要です。
`unihan_readings.json` は 7 MB 前後ですが、各サービスとも gzip / brotli で自動圧縮され、
転送量は 1.5 MB 程度になります。初回のみ読み込みに数秒かかり、以降はブラウザキャッシュが使われます。

### GitHub Pages

1. GitHub で新規リポジトリを作成し、このフォルダの内容をプッシュします。

   ```bash
   git init
   git add build_data.py index.html style.css app.js README.md unihan_readings.json unihan_sample.json
   git commit -m "Han Lookup"
   git branch -M main
   git remote add origin https://github.com/<ユーザー名>/han-lookup.git
   git push -u origin main
   ```

   `cache/` フォルダ（Unihan.zip）はコミット不要です。`.gitignore` に `cache/` を追加してください。

2. リポジトリの **Settings → Pages** を開き、
   **Source: Deploy from a branch** / **Branch: main** / **Folder: / (root)** を選んで Save。
3. 1〜2 分後に `https://<ユーザー名>.github.io/han-lookup/` で公開されます。

### Cloudflare Pages

**A. Git 連携**

1. [Cloudflare ダッシュボード](https://dash.cloudflare.com/) → **Workers & Pages → Create → Pages → Connect to Git**。
2. リポジトリを選択し、ビルド設定は以下のとおり。
   - Framework preset: **None**
   - Build command: （空欄）
   - Build output directory: `/`
3. **Save and Deploy** で `https://<プロジェクト名>.pages.dev/` に公開されます。以後は push するだけで自動更新。

**B. CLI で直接アップロード（Git 不要）**

```bash
npm install -g wrangler
wrangler login
wrangler pages deploy . --project-name han-lookup
```

### Netlify Drop

[app.netlify.com/drop](https://app.netlify.com/drop) にフォルダをドラッグ & ドロップするだけで公開できます。

### 公開時のヒント

- **データ更新**: Unicode の新バージョンが出たら `python build_data.py` を再実行して JSON を差し替えるだけです。
- **サイズ削減**: `--no-definition` で定義を省くと約 4 MB になります。
- **サブディレクトリ配信**: `app.js` は相対パスで JSON を読むため、どの階層に置いても動作します。
- **キャッシュ**: `fetch(url, { cache: "force-cache" })` を使っています。JSON を更新したのに反映されない場合は
  ファイル名にバージョンを付ける（例: `unihan_readings.v2.json`）か、`app.js` の `DATA_URLS` を変更してください。

## ライセンス

- アプリケーションコード: MIT License
- データ: Unicode® Unihan Database — [Unicode License v3](https://www.unicode.org/license.txt)
  （© Unicode, Inc. 配布時はライセンス表記を残してください）
