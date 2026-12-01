---
'@growi/mcp-server': patch
---

`addComment` now always sends `revision_id`, which GROWI requires. It uses the `revisionId` argument when given and otherwise attaches the comment to the latest revision of the page. Previously the field was omitted when `revisionId` was not given, and GROWI answered with `ok: false`, which the tool returned as if the comment had been added.
