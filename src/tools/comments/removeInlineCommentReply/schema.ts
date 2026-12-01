import { z } from 'zod';
import { appNameSchema } from '../../commons/app-name-schemas';

export const removeInlineCommentReplyParamSchema = z.object({
  id: z.string().describe('ID of the reply to remove (an item of getComments whose replyToId is an inline comment)'),

  // Name used to identify the GROWI App registered with the MCP Server
  ...appNameSchema.shape,
});

export type RemoveInlineCommentReplyParam = z.infer<typeof removeInlineCommentReplyParamSchema>;
