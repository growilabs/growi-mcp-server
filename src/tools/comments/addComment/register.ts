import apiv1 from '@growi/sdk-typescript/v1';
import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import { UserError } from 'fastmcp';
import { toApiUserError } from '../../../commons/api/to-api-user-error.js';
import { extractNewRevisionId } from '../../../commons/utils/growi-page.js';
import { resolveAppName } from '../../../commons/utils/resolve-app-name.js';
import { addCommentParamSchema } from './schema.js';

// GROWI requires commentForm.revision_id on every comment; when the caller does not give one, the
// comment is attached to the latest revision, as the GROWI UI does.
const fetchLatestRevisionId = async (pageId: string, appName: string): Promise<string> => {
  const { page } = await apiv3.getPage({ pageId }, { appName });
  return extractNewRevisionId({ page }) ?? '';
};

// apiv1 reports a refused request as HTTP 200 with `ok: false`, which the SDK types as a success.
const toApiV1FailureMessage = (result: unknown): string | undefined => {
  if (typeof result !== 'object' || result == null || (result as { ok?: unknown }).ok !== false) {
    return undefined;
  }
  const { error } = result as { error?: unknown };
  return typeof error === 'string' ? error : JSON.stringify(error);
};

export function registerAddCommentTool(server: FastMCP): void {
  server.addTool({
    name: 'addComment',
    description:
      'Add a comment to a page in GROWI, or reply to a regular comment by giving its ID as `replyTo`. To comment on a passage of the page body, use addInlineComment; to reply to an inline comment, use replyToInlineComment.',
    parameters: addCommentParamSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
      title: 'Add Comment',
    },
    execute: async (params) => {
      let result: unknown;
      try {
        const { appName, pageId, revisionId, comment, replyTo } = addCommentParamSchema.parse(params);
        const resolvedAppName = resolveAppName(appName);

        result = await apiv1.addComment(
          {
            commentForm: {
              page_id: pageId,
              revision_id: revisionId ?? (await fetchLatestRevisionId(pageId, resolvedAppName)),
              comment,
              ...(replyTo != null && { replyTo }),
            },
          },
          { appName: resolvedAppName },
        );
      } catch (error) {
        throw toApiUserError('Failed to add comment', error);
      }

      const failureMessage = toApiV1FailureMessage(result);
      if (failureMessage != null) {
        throw new UserError(`Failed to add comment: ${failureMessage}`);
      }
      return JSON.stringify(result);
    },
  });
}
