import type { FastMCP } from 'fastmcp';
import { registerAddCommentTool } from './addComment';
import { registerAddInlineCommentTool } from './addInlineComment';
import { registerGetCommentsTool } from './getComments';
import { registerRemoveCommentTool } from './removeComment';
import { registerRemoveInlineCommentTool } from './removeInlineComment';
import { registerRemoveInlineCommentReplyTool } from './removeInlineCommentReply';
import { registerReplyToInlineCommentTool } from './replyToInlineComment';
import { registerResolveInlineCommentTool } from './resolveInlineComment';
import { registerUpdateInlineCommentTool } from './updateInlineComment';
import { registerUpdateInlineCommentReplyTool } from './updateInlineCommentReply';

export async function loadCommentsTools(server: FastMCP): Promise<void> {
  registerGetCommentsTool(server);
  registerAddCommentTool(server);
  registerRemoveCommentTool(server);
  registerAddInlineCommentTool(server);
  registerReplyToInlineCommentTool(server);
  registerUpdateInlineCommentTool(server);
  registerUpdateInlineCommentReplyTool(server);
  registerResolveInlineCommentTool(server);
  registerRemoveInlineCommentTool(server);
  registerRemoveInlineCommentReplyTool(server);
}
