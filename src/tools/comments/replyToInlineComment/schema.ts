import { z } from 'zod';
import { appNameSchema } from '../../commons/app-name-schemas';

export const replyToInlineCommentParamSchema = z.object({
  id: z.string().describe('ID of the inline comment to reply to. Must be an inline comment itself (isInline true, replyToId null), not a reply'),
  comment: z.string().min(1).describe('Reply body (markdown)'),

  // Name used to identify the GROWI App registered with the MCP Server
  ...appNameSchema.shape,
});

export type ReplyToInlineCommentParam = z.infer<typeof replyToInlineCommentParamSchema>;
