import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import { toApiUserError } from '../../../commons/api/to-api-user-error.js';
import { resolveAppName } from '../../../commons/utils/resolve-app-name.js';
import { replyToInlineCommentParamSchema } from './schema.js';

export function registerReplyToInlineCommentTool(server: FastMCP): void {
  server.addTool({
    name: 'replyToInlineComment',
    description:
      'Reply to an inline comment in GROWI. Replies are one level deep: reply to the inline comment itself, not to one of its replies. Get the inline comments of a page with getComments (items with isInline true and replyToId null). Requires GROWI v8.0.4 or later.',
    parameters: replyToInlineCommentParamSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
      title: 'Reply to Inline Comment',
    },
    execute: async (params) => {
      try {
        const { appName, id, comment } = replyToInlineCommentParamSchema.parse(params);
        const result = await apiv3.postRepliesByIdForInlineComments(id, { comment }, { appName: resolveAppName(appName) });
        return JSON.stringify(result);
      } catch (error) {
        throw toApiUserError('Failed to reply to inline comment', error);
      }
    },
  });
}
