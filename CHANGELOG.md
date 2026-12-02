# @growi/mcp-server

## 1.9.0

### Minor Changes

- [#45](https://github.com/growilabs/growi-mcp-server/pull/45) [`1d7cfd8`](https://github.com/growilabs/growi-mcp-server/commit/1d7cfd8e9737c366c5319c503eef64bef16327ad) Thanks [@yuki-takei](https://github.com/yuki-takei)! - `addComment` can now reply to a regular comment: give the ID of the comment as `replyTo`. The comment must belong to the same page and must not be a reply itself; to reply to an inline comment, use `replyToInlineComment`. When GROWI refuses a comment (it answers `ok: false`), `addComment` now fails with GROWI's message instead of returning the refusal as if the comment had been added.

- [#43](https://github.com/growilabs/growi-mcp-server/pull/43) [`a7ae909`](https://github.com/growilabs/growi-mcp-server/commit/a7ae90983edcc86c46f825f41100dacee986dd40) Thanks [@yuki-takei](https://github.com/yuki-takei)! - Add tools to write inline comments: `addInlineComment`, `replyToInlineComment`, `updateInlineComment`, `updateInlineCommentReply`, `resolveInlineComment`, `removeInlineComment` and `removeInlineCommentReply`. `addInlineComment` takes a part of the page markdown (`markdownQuote`) and lets GROWI compute where the comment is anchored, so it requires GROWI v8.0.13 or later; the other tools work with GROWI v8.0.4 or later. When GROWI refuses a request, the error message now carries GROWI's error code and details, so that an agent can, for example, retry an ambiguous `markdownQuote` with one of the listed `markdownOffset` candidates.

  Update `@growi/sdk-typescript` to 1.17.0, which adds the `markdownQuote` request of `POST /inline-comments`.

### Patch Changes

- [#43](https://github.com/growilabs/growi-mcp-server/pull/43) [`a7ae909`](https://github.com/growilabs/growi-mcp-server/commit/a7ae90983edcc86c46f825f41100dacee986dd40) Thanks [@yuki-takei](https://github.com/yuki-takei)! - `addComment` now always sends `revision_id`, which GROWI requires. It uses the `revisionId` argument when given and otherwise attaches the comment to the latest revision of the page. Previously the field was omitted when `revisionId` was not given, and GROWI answered with `ok: false`, which the tool returned as if the comment had been added.

## 1.8.0

### Minor Changes

- [#41](https://github.com/growilabs/growi-mcp-server/pull/41) [`15b137b`](https://github.com/growilabs/growi-mcp-server/commit/15b137b4f0b06f39d1468c683b27ee1e2876ac9d) Thanks [@yuki-takei](https://github.com/yuki-takei)! - `getComments` now returns inline comments as well as regular comments. It calls the apiv3 `GET /comments` endpoint (SDK `apiv3.getComments`) instead of the deprecated `/comments.get`, which returned regular comments only. Each item has an `isInline` field to tell the two kinds apart.

### Patch Changes

- [#41](https://github.com/growilabs/growi-mcp-server/pull/41) [`a314326`](https://github.com/growilabs/growi-mcp-server/commit/a314326fc1569d3e990ceb06a60d4c6ba41a1d7e) Thanks [@yuki-takei](https://github.com/yuki-takei)! - `renamePage` now sends `revisionId` to `PUT /pages/rename`, which the server requires for non-empty pages. It uses the `revisionId` argument when given and otherwise fetches the latest revision of the page. Previously the field was never sent, so renaming a non-empty page was rejected with `invalid_body`.

## 1.7.1

### Patch Changes

- [#36](https://github.com/growilabs/growi-mcp-server/pull/36) [`3f6534e`](https://github.com/growilabs/growi-mcp-server/commit/3f6534ed36075827cd8acf201efe4fbfc3741578) Thanks [@yuki-takei](https://github.com/yuki-takei)! - Fix the Gemini CLI extension so that the MCP server actually starts.

  The extension manifest pointed at `dist/index.js` inside the extension directory, but that build output is never distributed: installing from a GitHub URL fetches the release's source archive, which does not contain it. Installation reported success while the GROWI tools stayed unavailable, and only the bundled skills worked.

  The extension now starts the server from npm with a pinned version, so it no longer depends on a build artifact that is not shipped. The pinned version, the extension's displayed version, and the Claude Code plugin version are all derived from the package version at release time.

- [#37](https://github.com/growilabs/growi-mcp-server/pull/37) [`0697765`](https://github.com/growilabs/growi-mcp-server/commit/0697765e8065cc3ebc097905a22105fdb6f3a9df) Thanks [@yuki-takei](https://github.com/yuki-takei)! - Update `@growi/sdk-typescript` to 1.14.0, which restores the generated symbol names that 1.13.0 had renamed.

  No call site changes: 1.14.0's generated names are identical to 1.12.0's, so the code already matches. The declared range is raised to `^1.14.0` because `^1.12.0` still resolved to the broken 1.13.0, whose symbol names came from the HTTP method and path rather than `operationId`.

- [#36](https://github.com/growilabs/growi-mcp-server/pull/36) [`4440911`](https://github.com/growilabs/growi-mcp-server/commit/4440911fdd415252ecb56a7303c545c5a3cb4c0b) Thanks [@yuki-takei](https://github.com/yuki-takei)! - Report the real package version to MCP clients instead of a hardcoded `1.0.0`.

  The server passed a literal `'1.0.0'` as the `version` field when constructing the FastMCP instance, so every connected client saw that fixed string regardless of which package version was actually running. Anyone checking a client's MCP connection details to confirm which release was live had no way to tell.

  The version is now read from `package.json` at build time, so it always matches the published package version.
