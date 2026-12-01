import { z } from 'zod';
import { appNameSchema } from '../../commons/app-name-schemas';

export const updateInlineCommentParamSchema = z.object({
  id: z.string().describe('ID of the inline comment to edit (isInline true, replyToId null)'),
  comment: z.string().min(1).describe('New comment body (markdown)'),

  // Name used to identify the GROWI App registered with the MCP Server
  ...appNameSchema.shape,
});

export type UpdateInlineCommentParam = z.infer<typeof updateInlineCommentParamSchema>;
