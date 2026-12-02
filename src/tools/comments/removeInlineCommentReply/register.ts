import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import { toApiUserError } from '../../../commons/api/to-api-user-error.js';
import { resolveAppName } from '../../../commons/utils/resolve-app-name.js';
import { removeInlineCommentReplyParamSchema } from './schema.js';

export function registerRemoveInlineCommentReplyTool(server: FastMCP): void {
  server.addTool({
    name: 'removeInlineCommentReply',
    description: 'Remove a reply to an inline comment in GROWI. Only the creator of the reply may remove it. Requires GROWI v8.0.4 or later.',
    parameters: removeInlineCommentReplyParamSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      // Removing an already-deleted reply errors instead of being a no-op, so it is not idempotent.
      idempotentHint: false,
      openWorldHint: true,
      title: 'Remove Inline Comment Reply',
    },
    execute: async (params) => {
      try {
        const { appName, id } = removeInlineCommentReplyParamSchema.parse(params);
        const result = await apiv3.deleteRepliesByIdForInlineComments(id, { appName: resolveAppName(appName) });
        return JSON.stringify(result);
      } catch (error) {
        throw toApiUserError('Failed to remove inline comment reply', error);
      }
    },
  });
}
