# クリアトレード銘柄スクリーナー

Mr.Kのクリアトレード理論（書籍）の考え方で、日本株と米国株の値動きの「規律」を点数にして並べるページです。売買の助言ではなく、本のルールで計算した目安です。

## 中身

- `index.html` `engine.js` `news.js`：ページ本体と計算。GitHub Pagesでそのまま表示できます。
- `ask.js`：質問欄（「クリアトレード理論に質問する」）。質問の言葉を読み取り、理論の要点（自分の言葉でまとめたもの）とその日の集計から答えを組み立てます。銘柄の判定は、ページのほかの場所と同じ計算を使います。このページではAIは使わず、質問はブラウザの外に送りません。APIキーなどの秘密の情報も入っていません。Claudeの中で開いた版だけ、見ている人のClaudeに答えを書いてもらいます。
- `data/stocks.json` `data/data.js`：日足のデータ。下の自動更新が書き換えます。
- `universe.json`：ページのくわしい欄で使う52銘柄（指数とETFを含む）。全銘柄の一覧は `universe_jp.json` `universe_us.json` です。
- `scripts/update_data.py`：日足を取り直してデータを作り直すスクリプト（Python 3、追加のライブラリなし）。
- `.github/workflows/update.yml`：日本株は月〜金の16:00、米国株は火〜土の7:00（日本時間）に、上場銘柄の一覧と全銘柄の日足を取り直し、点数を計算して保存します。Actionsの画面から手動でも動かせます（market に jp、us、all）。
- `scripts/listing.py`：東証の上場銘柄一覧（プライム・スタンダード・グロースの株式）と、Nasdaq Traderの銘柄一覧（Nasdaq・NYSE・NYSE Americanの普通株とADR）から対象を作ります。ETF、REIT、優先株、ワラントなどは入りません。
- `scripts/summarize.js`：ページと同じ `engine.js` で全銘柄の点数を出し、`data/summary_jp.js` `data/summary_us.js` と、ウィジェット用の `data/widget.json` を書きます。

## 使い始める手順

1. GitHubでリポジトリを作り、このフォルダの中身をすべて入れます。
2. Settings → Pages で、Source を「Deploy from a branch」、Branch を `main`、フォルダを `/ (root)` にします。数分でページのアドレスが出ます。
3. Settings → Actions → General → Workflow permissions を「Read and write permissions」にします（データを保存するため）。
4. Actions → 「株価を更新する」→ Run workflow で一度動かし、成功するか確かめます。

## 知っておくこと

- 無料のGitHubでPagesを使うには、リポジトリを公開にする必要があります。ページとコードは、アドレスを知っている人なら誰でも見られます。個人の情報は入っていません。投資資金などの入力は、見ている人のブラウザの中にだけ保存されます。
- 株価はYahoo Financeの公開チャートAPI（予備にStooq）から取ります。どちらも公式に提供されたAPIではないので、止まったり形が変わったりすることがあります。また、取ったデータを公開ページに載せてよいかは各サイトの利用規約によります。気になる場合はリポジトリを非公開にし、Pagesの代わりにダウンロードして手元で開いてください。
- 取れなかった銘柄は前回のデータを残します。5分の1を超える銘柄が取れなかったときは、データを書き換えずに失敗として止まります（Actionsの画面に赤い印が付きます）。
- ニュース欄（`news.js`）は自動では更新されません。作ったときの内容のままです。
- GitHubの予約実行は混み具合で数十分遅れることがあります。
