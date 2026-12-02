import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import { toApiUserError } from '../../../commons/api/to-api-user-error.js';
import { resolveAppName } from '../../../commons/utils/resolve-app-name.js';
import { resolveInlineCommentParamSchema } from './schema.js';

export function registerResolveInlineCommentTool(server: FastMCP): void {
  server.addTool({
    name: 'resolveInlineComment',
    description:
      'Mark an inline comment thread in GROWI as resolved, or reopen it with resolved=false. Anyone who may comment on the page may do this, not only the creator. Requires GROWI v8.0.4 or later.',
    parameters: resolveInlineCommentParamSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
      title: 'Resolve Inline Comment',
    },
    execute: async (params) => {
      try {
        const { appName, id, resolved } = resolveInlineCommentParamSchema.parse(params);
        const result = await apiv3.putResolveByIdForInlineComments(id, { resolved }, { appName: resolveAppName(appName) });
        return JSON.stringify(result);
      } catch (error) {
        throw toApiUserError('Failed to change the resolved state of inline comment', error);
      }
    },
  });
}
