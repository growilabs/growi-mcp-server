import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import type { Mock } from 'vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerRemoveInlineCommentTool } from './removeInlineComment/index.js';
import { registerRemoveInlineCommentReplyTool } from './removeInlineCommentReply/index.js';
import { registerReplyToInlineCommentTool } from './replyToInlineComment/index.js';
import { registerResolveInlineCommentTool } from './resolveInlineComment/index.js';
import { registerUpdateInlineCommentTool } from './updateInlineComment/index.js';
import { registerUpdateInlineCommentReplyTool } from './updateInlineCommentReply/index.js';

vi.mock('@growi/sdk-typescript/v3', () => ({
  default: {
    postRepliesByIdForInlineComments: vi.fn(),
    putInlineCommentsById: vi.fn(),
    putRepliesByIdForInlineComments: vi.fn(),
    putResolveByIdForInlineComments: vi.fn(),
    deleteInlineCommentsById: vi.fn(),
    deleteRepliesByIdForInlineComments: vi.fn(),
  },
}));

// Isolates these tests from config/default.ts, which parses process.env at import time.
vi.mock('../../commons/utils/resolve-app-name.js', () => ({
  resolveAppName: vi.fn((appName?: string) => appName ?? 'default'),
}));

interface CapturedTool {
  name: string;
  execute: (params: unknown) => Promise<string>;
}

const registerAndGetTool = (register: (server: FastMCP) => void): CapturedTool => {
  const tools: CapturedTool[] = [];
  const server = {
    addTool: (tool: CapturedTool) => {
      tools.push(tool);
    },
  } as unknown as FastMCP;
  register(server);
  return tools[0];
};

const options = { appName: 'default' };

const cases = [
  {
    name: 'replyToInlineComment',
    register: registerReplyToInlineCommentTool,
    params: { id: 'ic1', comment: 'reply' },
    sdk: () => apiv3.postRepliesByIdForInlineComments,
    expectedArgs: ['ic1', { comment: 'reply' }, options],
  },
  {
    name: 'updateInlineComment',
    register: registerUpdateInlineCommentTool,
    params: { id: 'ic1', comment: 'edited' },
    sdk: () => apiv3.putInlineCommentsById,
    expectedArgs: ['ic1', { comment: 'edited' }, options],
  },
  {
    name: 'updateInlineCommentReply',
    register: registerUpdateInlineCommentReplyTool,
    params: { id: 'r1', comment: 'edited' },
    sdk: () => apiv3.putRepliesByIdForInlineComments,
    expectedArgs: ['r1', { comment: 'edited' }, options],
  },
  {
    name: 'resolveInlineComment (resolved by default)',
    register: registerResolveInlineCommentTool,
    params: { id: 'ic1' },
    sdk: () => apiv3.putResolveByIdForInlineComments,
    expectedArgs: ['ic1', { resolved: true }, options],
  },
  {
    name: 'resolveInlineComment (reopen)',
    register: registerResolveInlineCommentTool,
    params: { id: 'ic1', resolved: false },
    sdk: () => apiv3.putResolveByIdForInlineComments,
    expectedArgs: ['ic1', { resolved: false }, options],
  },
  {
    name: 'removeInlineComment',
    register: registerRemoveInlineCommentTool,
    params: { id: 'ic1' },
    sdk: () => apiv3.deleteInlineCommentsById,
    expectedArgs: ['ic1', options],
  },
  {
    name: 'removeInlineCommentReply',
    register: registerRemoveInlineCommentReplyTool,
    params: { id: 'r1' },
    sdk: () => apiv3.deleteRepliesByIdForInlineComments,
    expectedArgs: ['r1', options],
  },
];

describe.each(cases)('$name tool', ({ register, params, sdk, expectedArgs }) => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('calls the matching inline comment API and returns its response', async () => {
    const mocked = sdk() as unknown as Mock;
    mocked.mockResolvedValue({ result: 'ok' });

    const response = JSON.parse(await registerAndGetTool(register).execute(params));

    expect(response).toEqual({ result: 'ok' });
    expect(mocked).toHaveBeenCalledWith(...expectedArgs);
  });

  it('reports the GROWI error code when the API refuses the request', async () => {
    const mocked = sdk() as unknown as Mock;
    mocked.mockRejectedValue(
      Object.assign(new Error('Request failed with status code 403'), {
        response: { status: 403, data: { errors: [{ code: 'inline-comment-forbidden', message: 'Not the creator' }] } },
      }),
    );

    await expect(registerAndGetTool(register).execute(params)).rejects.toThrow(/inline-comment-forbidden/);
  });
});
