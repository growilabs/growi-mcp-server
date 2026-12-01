import { z } from 'zod';
import { appNameSchema } from '../../commons/app-name-schemas';

export const resolveInlineCommentParamSchema = z.object({
  id: z.string().describe('ID of the inline comment (isInline true, replyToId null); replies have no resolved state'),
  resolved: z.boolean().default(true).describe('true to mark the thread resolved (default), false to reopen it'),

  // Name used to identify the GROWI App registered with the MCP Server
  ...appNameSchema.shape,
});

export type ResolveInlineCommentParam = z.infer<typeof resolveInlineCommentParamSchema>;
