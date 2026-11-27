# Design Document

## Overview

**Purpose**: AI エージェントが、GROWI の画面でできるコメントの操作（返信、編集、削除、インラインコメントの作成と解決、投稿時の Slack 通知）を MCP ツールから行えるようにする。

**Users**: GROWI MCP サーバーに接続した AI エージェント。`getComments` でコメントを読んだうえで、これらのツールを呼ぶ。

### Goals
- 返信・編集・削除は、通常コメントかインラインコメントかを AI エージェントが意識しなくてよい 1 つのツールで扱う
- インラインコメントの作成では、保存する引用文が「画面に表示される本文のテキスト」の部分文字列になることを保証する。保証できないときは作らない
- GROWI が拒否した操作を、成功として返さない

### Non-Goals
- GROWI 本体と SDK の変更（必要な API と型は SDK 1.16.0 で公開済み）
- 画面の描画を完全に再現すること。引用できる範囲を、そのまま表示されると確かめた部分に絞る（research.md の Decisions）
- 既存の `getComments` / `getPage*` 系ツールの変更

## Boundary Commitments
- **持つもの**: 6 つのコメント書き込みツール（新規 4、変更 2）、markdown から表示テキストを作る処理と引用文の位置を求める処理、コメントの種類の判定、旧 API の失敗の検出
- **持たないもの**: 誰が何をできるかの判定（GROWI が行い、MCP は結果を伝える）。`getComments` の応答の形
- **依存するもの**: `@growi/sdk-typescript` ^1.16.0 の v1 `addComment` / `updateComment` / `removeComment` と、v3 の `getComments`・インラインコメントの 7 関数。GROWI v8.0.13 以降

## Architecture

### 既存の構成との関係
ツールは `src/tools/comments/` 以下に、既存と同じ「`index.ts` / `schema.ts` / `register.ts` / 必要なら `service.ts`」の形で置く。markdown の処理は `src/commons/utils/markdown/` に置く（`parse-outline.ts` と同じ場所）。ページ本文と最新の版は、既存の `fetchPageBodyInfo`（`src/commons/utils/growi-page.ts`）で取る。

```
src/
  commons/
    api/
      assert-apiv1-ok.ts            # 旧 API の { ok: false } を例外にする
    utils/
      comment-target.ts              # getComments で対象コメントの種類を判定する
      markdown/
        rendered-text.ts             # markdown → 表示テキストと「引用できる範囲」
        inline-comment-anchor.ts     # 引用文 → 保存するアンカー（純粋関数）
        __fixtures__/rendered-text-golden.json
  tools/comments/
    addComment/          # 変更: 版の省略、Slack、失敗の検出
    removeComment/       # 変更: pageId（省略可）でインラインも正しく削除
    replyToComment/      # 新規
    updateComment/       # 新規
    addInlineComment/    # 新規
    resolveInlineComment/# 新規
```

### Technology Stack
- 追加する依存: `remark-gfm`、`remark-math`、`remark-directive`（GROWI 本体と同じ構文で解析するため）。既存の `remark-parse` / `remark-frontmatter` / `unified` と組み合わせる
- `parse-outline.ts` の解析経路は変えない（見出しの検出に gfm を使わない方針を保つ）。本 spec の処理は別の解析経路として持つ
- `mdast-util-to-string` は使わない。画像の alt や HTML のタグ文字列まで文字にしてしまい、画面と食い違うため（research.md）

## System Flows

### インラインコメントの作成
1. `fetchPageBodyInfo` でページの本文（markdown）と最新の版を取る
2. `buildRenderedText(body)` で、表示テキストの近似（`text`）と、引用できる範囲の一覧（`anchorableRuns`）を作る
3. `locateQuote(rendered, quote, occurrence)` で、引用文の出現箇所を探し、保存するアンカーを作る。失敗なら理由を返して終わる（作成 API は呼ばない）
4. SDK の `postInlineComments` を、`pageId`・`anchorOriginRevisionId`（1 の版）・`comment`・アンカーで呼ぶ

### 返信・編集・削除・解決
1. `resolveCommentTarget(pageId, commentId)` で `getComments` を呼び、対象の種類を判定する
2. 種類に応じて API を選ぶ

| 操作 | 通常コメント | インラインコメント |
|---|---|---|
| 返信 | v1 `addComment`（`replyTo` = スレッドの起点、`revision_id` = 最新の版） | v3 `postRepliesByIdForInlineComments`（id = 起点） |
| 編集 | v1 `updateComment`（`revision_id` = 最新の版） | 起点: `putInlineCommentsById` / 返信: `putRepliesByIdForInlineComments` |
| 削除 | v1 `removeComment` | 起点: `deleteInlineCommentsById` / 返信: `deleteRepliesByIdForInlineComments` |
| 解決 | （対象外。断る） | `putResolveByIdForInlineComments`（id = 起点） |

## Components and Interfaces

### markdown → 表示テキスト（`rendered-text.ts`）

```typescript
export interface TextRun {
  readonly start: number; // offset into text (UTF-16 code units)
  readonly end: number;
}

export interface RenderedText {
  /** Approximation of the browser's rendered text: used for counting occurrences and approxOffset. */
  readonly text: string;
  /** Ranges of `text` that render exactly as written; a stored quote must lie within one of them. */
  readonly anchorableRuns: readonly TextRun[];
}

export const buildRenderedText = (markdown: string): RenderedText;
```

解析は `unified().use(remarkParse).use(remarkFrontmatter).use(remarkGfm).use(remarkMath).use(remarkDirective)`。構文木を文書の順にたどり、次の規則で `text` と `anchorableRuns` を作る。

| ノード | `text` に足すもの | 引用できる範囲 |
|---|---|---|
| `text` | 値 | 続ける。ただし絵文字の名前（GROWI と同じ `/:(\+1\|[-\w]+):/`）の部分は境界にする |
| `inlineCode` | 値 | 続ける |
| `break`、`text` 内の改行 | `\n` | 続ける |
| `emphasis` / `strong` / `delete` / `link` | 子をたどる | 続ける（境目をまたいでよい） |
| `paragraph` / `heading` / `tableCell` | 子をたどる | このノードの始まりと終わりで範囲を区切る |
| `code`（言語が `drawio` / `mermaid` / `plantuml` / `csv` / `csv-h` / `tsv` / `tsv-h` / `math` 以外） | 値 | このブロック全体を 1 つの範囲にする |
| 上記の言語の `code` | なし | 境界 |
| `inlineMath` / `math` / `yaml` / `html` / `image` / `imageReference` / `footnoteReference` / ディレクティブ | なし（ディレクティブと `html` は近似として元の文字列を足してよい） | 境界 |
| その他のブロック（`list` / `listItem` / `blockquote` / `table` / `tableRow` / `footnoteDefinition` など） | 子をたどる | 子の規則に従う |

ブロックとブロックの間には `\n` を 1 つ足す（画面の段落の間と同じ）。見出しの `#` や注意書きのラベルなど、画面だけが足す文字は再現しない。これらは位置（`approxOffset`）を少しずらすだけで、引用文の照合には影響しない。

### 引用文 → アンカー（`inline-comment-anchor.ts`）

```typescript
export interface InlineCommentAnchorInput {
  readonly quote: string;
  readonly prefix: string;
  readonly suffix: string;
  readonly approxOffset: number;
}

export type LocateQuoteResult =
  | { readonly ok: true; readonly anchor: InlineCommentAnchorInput }
  | { readonly ok: false; readonly reason: 'not_found' }
  | { readonly ok: false; readonly reason: 'ambiguous'; readonly count: number; readonly snippets: readonly string[] }
  | { readonly ok: false; readonly reason: 'occurrence_out_of_range'; readonly count: number }
  | { readonly ok: false; readonly reason: 'not_anchorable' };

export const locateQuote = (rendered: RenderedText, quote: string, occurrence?: number): LocateQuoteResult;
```

- **照合**: `text` と `quote` の両方を NFC に正規化し、連続する空白文字（改行を含む）を 1 つの空白とみなして比べる。比較用の文字列から元の `text` の位置へ戻せる対応表を作り、見つかった範囲を元の位置に戻す
- **出現回数**: `text` 全体で数える（重ならない出現を先頭から）。0 回なら `not_found`。2 回以上で `occurrence` がなければ `ambiguous`（各出現の前後 20 文字ほどを `snippets` に入れる）。`occurrence` が回数を超えれば `occurrence_out_of_range`
- **引用できるか**: 選んだ出現の範囲が、`anchorableRuns` のどれか 1 つに収まっていなければ `not_anchorable`
- **保存する値**: `quote` は `text` の該当部分（AI エージェントの入力ではない）。`approxOffset` はその開始位置。`prefix` / `suffix` は前後 40 文字（画面の既定値と同じ）。サロゲートペアの途中では切らない

### コメントの種類の判定（`comment-target.ts`）

```typescript
export type CommentTarget =
  | { readonly kind: 'regular'; readonly id: string; readonly threadRootId: string; readonly isReply: boolean }
  | { readonly kind: 'inline'; readonly id: string; readonly originId: string; readonly isReply: boolean };

export class CommentNotFoundError extends Error {}

export const resolveCommentTarget = (pageId: string, commentId: string, appName: string): Promise<CommentTarget>;
```

`apiv3.getComments({ pageId })` の一覧から `id` が一致する項目を探す。見つからなければ `CommentNotFoundError`。`isInline` で種類を、`replyToId` で返信かどうかと起点の ID を決める。

### 旧 API の失敗の検出（`assert-apiv1-ok.ts`）

```typescript
export const assertApiV1Ok: <T extends { ok?: boolean; error?: unknown }>(result: T) => T;
```

旧 API は失敗も HTTP 200 で `{ ok: false, error }` として返す。`ok !== true` なら `GrowiApiError`（`statusCode` 200、`details` に `error`）を投げる。v1 を呼ぶ 3 つの経路（`addComment`、`updateComment`、`removeComment`）は必ずこれを通す。

### ツール

すべてのツールは、既存と同じく `appName`（省略可）を受け取り、`resolveAppName` で解決する。ツールの説明文は英語で書く。

| ツール | 引数 | 応答 | 主な説明文の内容 |
|---|---|---|---|
| `addComment`（変更） | `pageId`、`comment`、`revisionId?`、`slackChannels?: string[]` | 作られたコメント | 最上位のコメントだけを作る。返信は `replyToComment`。Slack 通知は GROWI に Slack 連携が設定されているときだけ届く |
| `replyToComment`（新規） | `pageId`、`commentId`、`comment`、`slackChannels?: string[]` | 作られた返信 | 通常・インラインのどちらにも返信できる。返信を指定するとスレッドの起点への返信になる。Slack 通知は通常コメントだけ |
| `updateComment`（新規） | `pageId`、`commentId`、`comment` | 更新後のコメント | どの種類のコメントも本文だけを変える。投稿者本人だけが編集できる |
| `removeComment`（変更） | `commentId`、`pageId?` | 成功 | `pageId` を渡すとインラインコメントも正しく削除する（渡すことを推奨）。起点を消すと返信も消える |
| `addInlineComment`（新規） | `pageId`、`quote`、`comment`、`occurrence?: number`（1 から） | 作られたインラインコメント | `quote` は画面に表示される本文のテキスト（markdown の記号なし）。1 つの段落・見出し・表のセル・コードブロックの中の文字列だけ。数式・画像・絵文字・脚注の参照を含めない |
| `resolveInlineComment`（新規） | `pageId`、`commentId`、`resolved: boolean` | 更新後のインラインコメント | 返信を指定するとスレッドの起点の状態を変える。通常コメントには解決の状態がない |

- `slackChannels` は SDK の `slackNotificationForm` に `{ isSlackEnabled: true, slackChannels: channels.join(',') }` として渡す。チャンネル名にカンマを含むものは引数の検証で拒否する
- `addComment` と通常コメントへの返信・編集の `revision_id` には、`fetchPageBodyInfo` で取った最新の版を使う（`addComment` で `revisionId` が渡されたときはそれを使う）
- `removeComment` は `pageId` がなければ従来どおり v1 `removeComment` を呼ぶ（要件 4.4）
- 注釈（annotations）: `removeComment` は `destructiveHint: true`。`updateComment` は `destructiveHint: true`（本文を上書きするため）。作成系と解決は `destructiveHint: false`

## Error Handling

ツールの失敗は、既存のツールと同じく `UserError` で返す。

| 状況 | 返すもの |
|---|---|
| `CommentNotFoundError` | 「コメントがこのページに見つからない」。`getComments` で ID を確かめるよう促す |
| 種類が合わない（通常コメントを解決しようとした、インラインコメントへの返信に Slack を指定した） | 理由を 1 文で |
| `locateQuote` の失敗 | 理由ごとの文。`not_found` は表示テキストのとおりに引用し直すよう、`ambiguous` は回数と各出現の前後を示して `occurrence` の指定を、`not_anchorable` は 1 つの段落の中の、数式・画像・絵文字を含まない文字列にするよう促す |
| `GrowiApiError`（`assertApiV1Ok` が投げたものを含む）/ SDK の 4xx | GROWI が返したメッセージとエラーのコードをそのまま含める（権限がない、投稿者本人でない、読み取り専用の利用者、など） |
| ページが見つからない（`fetchPageBodyInfo` や v3 の 404） | 「ページが見つからないか閲覧できない」 |

## Testing Strategy

- **`rendered-text.ts` / `inline-comment-anchor.ts`（単体）**: 正解データ（`__fixtures__/rendered-text-golden.json`。research.md の実測結果）を使い、各 fixture について「引用できると判定した範囲の文字列が、画面のテキストの部分文字列である」ことを確かめる。あわせて、数式・画像・絵文字・脚注の参照・ディレクティブ・図のコードブロックをまたぐ引用が `not_anchorable` か `not_found` になること、ソフト改行を空白で書いた引用が見つかり保存値が `\n` を含むこと、出現回数と `occurrence` の扱い、サロゲートペアを切らないことを確かめる
- **`comment-target.ts`（単体）**: `getComments` を差し替え、通常・インライン・起点・返信・見つからない場合の判定を確かめる
- **各ツール（単体）**: SDK を差し替え（既存の `getComments/register.test.ts` と同じ方法）、種類ごとに正しい API が正しい引数で呼ばれること、旧 API の `{ ok: false }` が失敗になること、`removeComment` が `pageId` なしで従来の経路を使うことを確かめる
- **手動の確認**: 開発用の GROWI に対して、各ツールでコメントを作り、画面でハイライトと返信の表示を確かめる

## Requirements Traceability

| 要件 | 実現する部品 |
|---|---|
| 1.1–1.5 | `replyToComment`、`resolveCommentTarget` |
| 2.1–2.8 | `addInlineComment`、`buildRenderedText`、`locateQuote` |
| 3.1–3.5 | `updateComment`、`resolveCommentTarget` |
| 4.1–4.5 | `removeComment`、`resolveCommentTarget` |
| 5.1–5.3 | `resolveInlineComment`、`resolveCommentTarget` |
| 6.1–6.5 | `addComment`、`replyToComment`（Slack の引数と検証） |
| 7.1–7.3 | `assertApiV1Ok`、各ツールのエラー変換 |
