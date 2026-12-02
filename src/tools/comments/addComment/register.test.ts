import apiv1 from '@growi/sdk-typescript/v1';
import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import type { Mock } from 'vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAddCommentTool } from './register.js';

vi.mock('@growi/sdk-typescript/v1', () => ({
  default: {
    addComment: vi.fn(),
  },
}));

vi.mock('@growi/sdk-typescript/v3', () => ({
  default: {
    getPage: vi.fn(),
  },
}));

// Isolates these tests from config/default.ts, which parses process.env at import time.
vi.mock('../../../commons/utils/resolve-app-name.js', () => ({
  resolveAppName: vi.fn((appName?: string) => appName ?? 'default'),
}));

const mockedAddComment = apiv1.addComment as unknown as Mock;
const mockedGetPage = apiv3.getPage as unknown as Mock;

interface CapturedTool {
  name: string;
  execute: (params: unknown) => Promise<string>;
}

const registerAndGetTool = (): CapturedTool => {
  const tools: CapturedTool[] = [];
  const server = {
    addTool: (tool: CapturedTool) => {
      tools.push(tool);
    },
  } as unknown as FastMCP;
  registerAddCommentTool(server);
  return tools[0];
};

describe('addComment tool', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('attaches the comment to the latest revision when revisionId is omitted', async () => {
    mockedGetPage.mockResolvedValue({ page: { _id: 'page1', revision: { _id: 'latestRev', body: 'body' } } });
    mockedAddComment.mockResolvedValue({ ok: true });

    await registerAndGetTool().execute({ pageId: 'page1', comment: 'hello' });

    expect(mockedAddComment).toHaveBeenCalledWith({ commentForm: { page_id: 'page1', revision_id: 'latestRev', comment: 'hello' } }, { appName: 'default' });
  });

  it('uses the given revisionId', async () => {
    mockedAddComment.mockResolvedValue({ ok: true });

    await registerAndGetTool().execute({ pageId: 'page1', revisionId: 'rev1', comment: 'hello' });

    expect(mockedAddComment).toHaveBeenCalledWith({ commentForm: { page_id: 'page1', revision_id: 'rev1', comment: 'hello' } }, { appName: 'default' });
  });

  it('replies to a regular comment when replyTo is given', async () => {
    mockedAddComment.mockResolvedValue({ ok: true });

    await registerAndGetTool().execute({ pageId: 'page1', revisionId: 'rev1', comment: 'a reply', replyTo: 'c1' });

    expect(mockedAddComment).toHaveBeenCalledWith(
      { commentForm: { page_id: 'page1', revision_id: 'rev1', comment: 'a reply', replyTo: 'c1' } },
      { appName: 'default' },
    );
  });

  it('fails with the GROWI message when GROWI answers ok: false', async () => {
    mockedAddComment.mockResolvedValue({
      ok: false,
      error: 'The reply target must be a top-level, non-inline comment of this page.',
    });

    const promise = registerAndGetTool().execute({ pageId: 'page1', revisionId: 'rev1', comment: 'a reply', replyTo: 'r1' });

    await expect(promise).rejects.toThrow(/The reply target must be a top-level, non-inline comment of this page/);
  });
});
