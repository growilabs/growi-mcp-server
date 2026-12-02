---
'@growi/mcp-server': minor
---

`addComment` can now reply to a regular comment: give the ID of the comment as `replyTo`. The comment must belong to the same page and must not be a reply itself; to reply to an inline comment, use `replyToInlineComment`. When GROWI refuses a comment (it answers `ok: false`), `addComment` now fails with GROWI's message instead of returning the refusal as if the comment had been added.
