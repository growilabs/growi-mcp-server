---
'@growi/mcp-server': minor
---

Add tools to write inline comments: `addInlineComment`, `replyToInlineComment`, `updateInlineComment`, `updateInlineCommentReply`, `resolveInlineComment`, `removeInlineComment` and `removeInlineCommentReply`. `addInlineComment` takes a part of the page markdown (`markdownQuote`) and lets GROWI compute where the comment is anchored, so it requires GROWI v8.0.13 or later; the other tools work with GROWI v8.0.4 or later. When GROWI refuses a request, the error message now carries GROWI's error code and details, so that an agent can, for example, retry an ambiguous `markdownQuote` with one of the listed `markdownOffset` candidates.

Update `@growi/sdk-typescript` to 1.17.0, which adds the `markdownQuote` request of `POST /inline-comments`.
