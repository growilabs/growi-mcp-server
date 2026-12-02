import { z } from 'zod';
import { appNameSchema } from '../../commons/app-name-schemas';

export const updateInlineCommentReplyParamSchema = z.object({
  id: z.string().describe('ID of the reply to edit (an item of getComments whose replyToId is an inline comment)'),
  comment: z.string().min(1).describe('New reply body (markdown)'),

  // Name used to identify the GROWI App registered with the MCP Server
  ...appNameSchema.shape,
});

export type UpdateInlineCommentReplyParam = z.infer<typeof updateInlineCommentReplyParamSchema>;
