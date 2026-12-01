import { z } from 'zod';
import { appNameSchema } from '../../commons/app-name-schemas';

export const addInlineCommentParamSchema = z.object({
  pageId: z.string().describe('ID of the page to comment on'),
  markdownQuote: z
    .string()
    .min(1)
    .max(2000)
    .describe(
      'The passage to comment on: an exact substring of the page body markdown, markdown syntax included (for example `**bold** text`), copied from the body markdown returned by getPageWholeContents (`page.revision.body`) or getPageSection (`body`). At most 2000 characters.',
    ),
  markdownOffset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe(
      'Where the passage starts in the body (optional). Only needed when `markdownQuote` occurs more than once: send the `offset` of the candidate you want from the `inline-comment-quote-ambiguous` error.',
    ),
  revisionId: z
    .string()
    .optional()
    .describe(
      'ID of the revision you read the body from (optional): `page.revision._id` of getPageWholeContents or `revisionId` of getPageSection. When given and the page has changed since, the call fails with `inline-comment-revision-outdated` instead of commenting on a body you have not seen.',
    ),
  comment: z.string().min(1).describe('Comment body (markdown)'),

  // Name used to identify the GROWI App registered with the MCP Server
  ...appNameSchema.shape,
});

export type AddInlineCommentParam = z.infer<typeof addInlineCommentParamSchema>;
