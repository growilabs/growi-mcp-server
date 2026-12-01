import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import { toApiUserError } from '../../../commons/api/to-api-user-error.js';
import { resolveAppName } from '../../../commons/utils/resolve-app-name.js';
import { updateInlineCommentReplyParamSchema } from './schema.js';

export function registerUpdateInlineCommentReplyTool(server: FastMCP): void {
  server.addTool({
    name: 'updateInlineCommentReply',
    description: 'Change the body of a reply to an inline comment in GROWI. Only the creator of the reply may edit it. Requires GROWI v8.0.4 or later.',
    parameters: updateInlineCommentReplyParamSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
      title: 'Update Inline Comment Reply',
    },
    execute: async (params) => {
      try {
        const { appName, id, comment } = updateInlineCommentReplyParamSchema.parse(params);
        const result = await apiv3.putRepliesByIdForInlineComments(id, { comment }, { appName: resolveAppName(appName) });
        return JSON.stringify(result);
      } catch (error) {
        throw toApiUserError('Failed to update inline comment reply', error);
      }
    },
  });
}
