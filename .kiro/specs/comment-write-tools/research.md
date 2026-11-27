# Research Log: comment-write-tools

## GROWI の画面が「表示された本文のテキスト」をどう作っているか（実測）

### 背景
インラインコメントの引用文（`quote`）は、GROWI の画面が本文の DOM から作るテキスト（`apps/app/src/features/inline-comment/client/services/rendered-text.ts` の `renderedTextOf`）の中で探し直される。MCP サーバーは markdown しか持たないので、markdown から同じテキストをどこまで再現できるかが、作成ツールの設計の前提になる。

### 方法
GROWI 本体（2026-11-27 時点の master）で、画面と同じ描画オプション（`generateViewOptions`）と `RevisionRenderer` を使って fixture を happy-dom に描画し、`renderedTextOf(container).text` を出力した（捨てる前提の確認用テストで実施。GROWI 側にはコミットしていない）。設定は `isEnabledLinebreaks: false`、`isEnabledXssPrevention: true`（Recommended）。出力は `src/commons/utils/markdown/__fixtures__/rendered-text-golden.json` として本リポジトリのテストの正解データに置く。

### 結果

| 入力（markdown） | 画面のテキスト | 扱い |
|---|---|---|
| `First para with **bold** and *em*.\n\nSecond para.` | `First para with bold and em.\nSecond para.` | 強調の記号は消え、段落の間は `\n` 1 つ |
| `line one\nline two`（ソフト改行） / 行末スペース 2 つの改行 | どちらも `line one\nline two` | 改行は `\n` |
| `# Heading One\n\nbody` | `#Heading One\nbody` | 見出しの前に `#`（見出しへのリンクの記号）が付く |
| `hello :smile: world` | `hello 😄 world` | 絵文字の名前は文字に置き換わる |
| `before $x^2$ after` / `$$…$$` | `before  after` / `before\n\nafter` | 数式はテキストに含まれない（`.katex` を除外） |
| `keep ~~gone~~ keep` | `keep gone keep` | 取り消し線の中身は残る |
| 表 `\| a \| b \|…\| c1 \| d1 \|` | `\n…\nabc1d1` | セルの文字が区切りなしでつながり、前に改行が多数付く |
| 脚注 `text[^1]` + 定義 | `text1\n#Footnotes\n\n\nnote body ↩\n\n\n` | 参照は番号に、定義の後に `↩` が付く |
| `x <span>inner</span> y` | `x inner y` | 許可されたタグは中身だけが残る |
| `pre ![alt text](…) post` | `pre  post` | 画像は文字を持たない（alt も含まれない） |
| `see [link text](…) now` / 自動リンク | リンクの文字 / URL がそのまま | |
| `` use `npm i` here `` | `use npm i here` | インラインコードは中身 |
| ```` ```js ```` のコードブロック / 言語なし | 中身のテキストそのまま（言語名やボタンの文字はない） | |
| ```` ```drawio ```` | `` | 図は文字を持たない |
| ```` ```csv ```` | `\n…\nh1h2v1v2` | 表に変換される |
| `a :name[label] b` / `::name[label]` | 書いたまま | 未知のディレクティブはそのまま出る |
| リスト / 引用 | 項目や引用の文字の前後に `\n` が付く | |
| frontmatter | 含まれない | |
| `> [!NOTE]\n> note text` | `infoNotenote text` | 先頭にアイコン名とラベルが付く |
| `$lsx()` | `progress_activity$lsx(prefix=/probe)` | 読み込み中の表示。読み込み後はページ一覧になる |

### 分かったこと
- 1 つの段落・見出し・表のセルの中では、記号を取り除いた文字列（`text` と `inlineCode` の値、改行は `\n`）が、画面のテキストとそのまま一致する。強調・取り消し線・リンクの境目をまたいでも一致する
- 一致しないのは、数式・画像・絵文字の名前・脚注の参照・ディレクティブ・HTML のタグそのもの・図や表に変わるコードブロック。これらを含む範囲の引用は、画面のテキストに見つからない
- ブロックの間や、見出し・注意書き・表の前後には、markdown にない文字（`\n`、`#`、`infoNote` など）が入る。これは引用文の照合には影響しないが、位置（`approxOffset`）はずれる

## Decisions

### 引用できる範囲は「そのまま表示される文字の連なり」に限る（許可する側を列挙する）
- **Context**: 画面の描画を完全にまねるのは難しい（プラグインが多く、表示の部品が文字を足す）。まねきれずに引用文を受け付けると、画面で見つからないコメントが黙って作られる（要件 2.3 が防ぎたいこと）
- **Options**: (A) 画面の描画をまねて全文を作り、その中で探す / (B) そのまま表示されると実測で確かめたノードだけを「引用できる範囲」とし、それ以外は境界として扱う
- **Selected**: B
- **Rationale**: 保証したいのは「保存する引用文が、画面のテキストの部分文字列になっていること」だけである。B なら、確かめたものだけを受け付けるので、この保証が崩れない。誤って断ると AI エージェントが言い直すだけで済むが、誤って受け付けると見えない失敗になる
- **Trade-offs**: 絵文字や数式を含む文は引用できない。断るときに理由を返すので、AI エージェントは範囲を狭めて引用し直せる

### 照合はゆるく、保存は厳密に
- **Context**: AI エージェントは、ソフト改行の位置を空白で書いたり、Unicode の正規化形が違ったりする
- **Selected**: NFC に正規化し、連続する空白文字（改行を含む）を 1 つの空白とみなして照合する。保存する `quote` は AI エージェントの入力ではなく、MCP サーバーが作ったテキストの該当部分（画面と同じ `\n` を含む）にする
- **Rationale**: 画面は保存された `quote` でまず完全一致を探す。画面と同じ文字列を保存すれば、完全一致の経路で見つかる

### 位置と出現回数は、より広い近似のテキストで数える
- **Context**: `approxOffset` は、同じ引用文が本文に複数あるときに、画面がどれを選ぶかを決める。引用できる範囲だけで出現回数を数えると、コードブロックの中などにある同じ文字列を数え落とし、画面が別の箇所を選ぶおそれがある
- **Selected**: 引用できるかの判定とは別に、コードブロックや表の文字も含めた近似のテキストを作り、出現回数・何番目か・`approxOffset` はこちらで数える。指定された番目の出現が引用できない範囲にあれば断る
- **Rationale**: 画面の探し直しが見る候補の集合に近づけるため

### 種類の判定には `getComments` を使い、ページの指定を必須にする
- **Context**: GROWI にはコメントを ID で 1 件だけ取る API がない
- **Options**: (A) `getComments(pageId)` の一覧から探す / (B) インライン用の API を順に呼び、エラーのコード（`inline-comment-not-origin` など）で種類を推定する
- **Selected**: A
- **Rationale**: B はエラーを使って分岐するため、失敗の理由と種類の判定が混ざり、呼び出しも最大 3 回になる。A は 1 回の取得で、種類・起点か返信か・起点の ID がまとめて分かる。AI エージェントは `getComments` でコメントを読んだ直後なので、ページ ID を持っている
- **Trade-offs**: 既存の `removeComment` は、ページを指定しない呼び出しを壊さないために、ページの指定を省略可能にする（省略時は従来の経路）

### Slack 通知は通常コメントだけ
- GROWI のインラインコメントの API は Slack 通知を受け付けない。インラインコメントへの返信でチャンネルが指定された場合は、黙って無視せずに断る（要件 6.4）

### SDK 1.16.0 への更新はこの spec で行う
- SDK 1.16.0 で `addComment` の `revision_id` が必須の型になり、依存を上げるだけでは既存の `addComment` が型チェックで失敗する。自動で立つ依存更新の PR は使わず、`addComment` の修正（要件 6.1）と同じ変更で上げる
