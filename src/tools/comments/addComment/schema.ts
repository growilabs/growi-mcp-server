import { z } from 'zod';
import { appNameSchema } from '../../commons/app-name-schemas';

export const addCommentParamSchema = z.object({
  pageId: z.string().describe('ID of the page to add a comment to'),
  revisionId: z.string().optional().describe('ID of the revision to attach the comment to (optional). Defaults to the latest revision of the page'),
  comment: z.string().min(1).describe('Comment body text'),
  replyTo: z
    .string()
    .optional()
    .describe(
      'ID of the comment to reply to (optional). It must be a regular comment of the same page that is not itself a reply (an item of getComments with isInline false and replyToId null). Omit it to post a new comment.',
    ),

  // Name used to identify the GROWI App registered with the MCP Server
  ...appNameSchema.shape,
});

export type AddCommentParam = z.infer<typeof addCommentParamSchema>;
