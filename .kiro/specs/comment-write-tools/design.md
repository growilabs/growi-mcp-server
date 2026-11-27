# Design Document

## Overview

GROWI の画面でできるコメントの操作（返信、編集、削除、インラインコメントの作成と解決、投稿時の Slack 通知）を、GROWI 本体の API（SDK 経由）の薄いラッパーとして MCP ツールにする。

MCP サーバーが持つ処理は次の 2 つだけである。
- 対象のコメントが通常かインラインか、起点か返信かを調べて、呼ぶ API を選ぶ
- 旧 API が成功の応答コードのまま返す失敗を、失敗として扱う

インラインコメントの引用文の位置の計算は GROWI 本体が行う。MCP サーバーは本文の表示を再現しない（要件 2.6）。

## Boundary Commitments
- **持つもの**: 6 つのツール（新規 4、変更 2）、対象コメントの種類の判定、旧 API の失敗の検出
- **持たないもの**: 誰が何をできるかの判定、引用文の位置の計算（どちらも GROWI 本体が行い、MCP は結果を伝える）
- **依存するもの**: `@growi/sdk-typescript` ^1.16.0。`addInlineComment` だけは、GROWI 本体の作成 API が「引用文と何番目か」で作成できるようになった版の SDK に依存する

## ツールと呼ぶ API

| ツール | 引数 | 通常コメント | インラインコメント |
|---|---|---|---|
| `addComment`（変更） | `pageId`、`comment`、`revisionId?`、`slackChannels?: string[]` | v1 `addComment` | — |
| `replyToComment`（新規） | `pageId`、`commentId`、`comment`、`slackChannels?: string[]` | v1 `addComment`（`replyTo` = スレッドの起点） | v3 `postRepliesByIdForInlineComments`（id = 起点）。`slackChannels` があれば断る |
| `updateComment`（新規） | `pageId`、`commentId`、`comment` | v1 `updateComment` | 起点: `putInlineCommentsById` / 返信: `putRepliesByIdForInlineComments` |
| `removeComment`（変更） | `commentId`、`pageId?` | v1 `removeComment` | 起点: `deleteInlineCommentsById` / 返信: `deleteRepliesByIdForInlineComments`。`pageId` がなければ従来どおり v1 |
| `addInlineComment`（新規） | `pageId`、`markdownQuote`、`comment`、`markdownOffset?: number` | — | v3 `postInlineComments`（markdown の一部での入力。`revisionId` は渡さない） |
| `resolveInlineComment`（新規） | `pageId`、`commentId`、`resolved: boolean` | 断る（解決の状態がない） | `putResolveByIdForInlineComments`（id = 起点） |

- v1 の `revision_id` は、`addComment` で `revisionId` が渡されたときはそれを、それ以外は `fetchPageBodyInfo`（既存）で取ったページの最新の版を使う
- `slackChannels` は `slackNotificationForm: { isSlackEnabled: true, slackChannels: channels.join(',') }` にして渡す。カンマを含むチャンネル名は引数の検証で拒否する
- ツールの説明文（英語）に書くこと: `addComment` は最上位のコメントだけを作る／返信は `replyToComment`／Slack 通知は GROWI に Slack 連携が設定されているときだけ届く／起点を削除すると返信も消える／`addInlineComment` の `markdownQuote` はページ読み取りツールが返す markdown をそのまま切り出したもの／複数あると言われたら、GROWI が返した開始位置を `markdownOffset` に写す（数えない）／`removeComment` には `pageId` を渡すことを推奨
- 注釈（annotations）: `removeComment` と `updateComment` は `destructiveHint: true`、それ以外は `false`

## 共通の部品

ツールは既存と同じ形（`index.ts` / `schema.ts` / `register.ts` / 必要なら `service.ts`）で `src/tools/comments/` に置く。共通の部品は 2 つ。

```typescript
// src/commons/utils/comment-target.ts
export type CommentTarget =
  | { readonly kind: 'regular'; readonly id: string; readonly threadRootId: string; readonly isReply: boolean }
  | { readonly kind: 'inline'; readonly id: string; readonly originId: string; readonly isReply: boolean };

export class CommentNotFoundError extends Error {}

/** Looks the comment up in GET /comments of the page (there is no single-comment API). */
export const resolveCommentTarget = (pageId: string, commentId: string, appName: string): Promise<CommentTarget>;
```

```typescript
// src/commons/api/assert-apiv1-ok.ts
/** apiv1 reports failures as HTTP 200 with { ok: false, error }; turn them into a GrowiApiError. */
export const assertApiV1Ok: <T extends { ok?: boolean; error?: unknown }>(result: T) => T;
```

種類の判定に `getComments` を使う理由（エラーのコードで種類を推定する案を採らない理由）は research.md に書く。

## Error Handling

既存のツールと同じく `UserError` で返す。GROWI が返したメッセージとエラーのコードは、そのまま含める（権限がない、投稿者本人でない、読み取り専用の利用者、引用文が見つからない、引用文が複数ある、など）。MCP サーバーが自分で判定して返すのは、コメントがそのページに見つからない場合と、種類が合わない場合（通常コメントの解決、インラインコメントへの返信での Slack 指定）だけである。

## Testing Strategy

- `comment-target.ts`: `getComments` を差し替え、通常・インライン・起点・返信・見つからない場合の判定を確かめる
- `assert-apiv1-ok.ts`: `{ ok: false }` が失敗になり、`{ ok: true }` がそのまま返ることを確かめる
- 各ツール: SDK を差し替え（既存の `getComments/register.test.ts` と同じ方法）、種類ごとに正しい関数が正しい引数で呼ばれること、GROWI の拒否が失敗として返ることを確かめる
- 手動の確認: 開発用の GROWI で各ツールを呼び、画面で表示を確かめる

## Requirements Traceability

| 要件 | 実現する部品 |
|---|---|
| 1.1–1.5 | `replyToComment`、`resolveCommentTarget` |
| 2.1–2.8 | `addInlineComment`（判定は GROWI 本体） |
| 3.1–3.5 | `updateComment`、`resolveCommentTarget` |
| 4.1–4.5 | `removeComment`、`resolveCommentTarget` |
| 5.1–5.3 | `resolveInlineComment`、`resolveCommentTarget` |
| 6.1–6.5 | `addComment`、`replyToComment` |
| 7.1–7.3 | `assertApiV1Ok`、各ツールのエラー変換 |
