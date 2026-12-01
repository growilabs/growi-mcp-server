import { z } from 'zod';
import { appNameSchema } from '../../commons/app-name-schemas';

export const removeInlineCommentParamSchema = z.object({
  id: z.string().describe('ID of the inline comment to remove (isInline true, replyToId null)'),

  // Name used to identify the GROWI App registered with the MCP Server
  ...appNameSchema.shape,
});

export type RemoveInlineCommentParam = z.infer<typeof removeInlineCommentParamSchema>;
