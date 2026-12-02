import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import { toApiUserError } from '../../../commons/api/to-api-user-error.js';
import { resolveAppName } from '../../../commons/utils/resolve-app-name.js';
import { addInlineCommentParamSchema } from './schema.js';

export function registerAddInlineCommentTool(server: FastMCP): void {
  server.addTool({
    name: 'addInlineComment',
    description: [
      'Add an inline comment to a page in GROWI: a comment anchored to a passage of the page body, shown highlighted on the page. Requires GROWI v8.0.13 or later.',
      'Give the passage as `markdownQuote`, copied exactly from the page body markdown. GROWI finds it in the latest revision and anchors the comment there.',
      'If the call fails, the error message contains the GROWI error code:',
      '- `inline-comment-quote-ambiguous`: the passage occurs more than once. `args.candidates` lists occurrences (`offset`, `line`, `snippet`); call again with the chosen `offset` as `markdownOffset`. Alternatively, lengthen `markdownQuote` until it is unique.',
      '- `inline-comment-quote-offset-mismatch`: no occurrence starts at `markdownOffset`; pick an `offset` from `args.candidates`.',
      '- `inline-comment-quote-not-found`: the passage is not in the latest revision; read the page again and copy the passage exactly.',
      '- `inline-comment-quote-not-anchorable`: the passage shows no text on the page (an image, a formula or markup only) or reaches into a drawio/mermaid/plantuml block; choose a different passage. Retrying the same passage will fail again.',
      '- `inline-comment-revision-outdated` (HTTP 409): the page changed after the revision given as `revisionId`; read the page again and retry.',
      'Use replyToInlineComment to reply to an existing inline comment.',
    ].join('\n'),
    parameters: addInlineCommentParamSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
      title: 'Add Inline Comment',
    },
    execute: async (params) => {
      try {
        const { appName, pageId, comment, markdownQuote, markdownOffset, revisionId } = addInlineCommentParamSchema.parse(params);

        const result = await apiv3.postInlineComments(
          {
            pageId,
            comment,
            markdownQuote,
            ...(markdownOffset != null && { markdownOffset }),
            ...(revisionId != null && { revisionId }),
          },
          { appName: resolveAppName(appName) },
        );

        return JSON.stringify(result);
      } catch (error) {
        throw toApiUserError('Failed to add inline comment', error);
      }
    },
  });
}
