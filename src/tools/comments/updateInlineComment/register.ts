import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import { toApiUserError } from '../../../commons/api/to-api-user-error.js';
import { resolveAppName } from '../../../commons/utils/resolve-app-name.js';
import { updateInlineCommentParamSchema } from './schema.js';

export function registerUpdateInlineCommentTool(server: FastMCP): void {
  server.addTool({
    name: 'updateInlineComment',
    description:
      'Change the body of an inline comment in GROWI. The quoted passage and the resolved state stay as they are. Only the creator of the comment may edit it. To edit a reply, use updateInlineCommentReply. Requires GROWI v8.0.4 or later.',
    parameters: updateInlineCommentParamSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
      title: 'Update Inline Comment',
    },
    execute: async (params) => {
      try {
        const { appName, id, comment } = updateInlineCommentParamSchema.parse(params);
        const result = await apiv3.putInlineCommentsById(id, { comment }, { appName: resolveAppName(appName) });
        return JSON.stringify(result);
      } catch (error) {
        throw toApiUserError('Failed to update inline comment', error);
      }
    },
  });
}
