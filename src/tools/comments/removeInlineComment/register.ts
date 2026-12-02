import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import { toApiUserError } from '../../../commons/api/to-api-user-error.js';
import { resolveAppName } from '../../../commons/utils/resolve-app-name.js';
import { removeInlineCommentParamSchema } from './schema.js';

export function registerRemoveInlineCommentTool(server: FastMCP): void {
  server.addTool({
    name: 'removeInlineComment',
    description:
      'Remove an inline comment from a page in GROWI, together with all of its replies. Only the creator of the comment may remove it. To remove a single reply, use removeInlineCommentReply. Requires GROWI v8.0.4 or later.',
    parameters: removeInlineCommentParamSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      // Removing an already-deleted comment errors instead of being a no-op, so it is not idempotent.
      idempotentHint: false,
      openWorldHint: true,
      title: 'Remove Inline Comment',
    },
    execute: async (params) => {
      try {
        const { appName, id } = removeInlineCommentParamSchema.parse(params);
        const result = await apiv3.deleteInlineCommentsById(id, { appName: resolveAppName(appName) });
        return JSON.stringify(result);
      } catch (error) {
        throw toApiUserError('Failed to remove inline comment', error);
      }
    },
  });
}
