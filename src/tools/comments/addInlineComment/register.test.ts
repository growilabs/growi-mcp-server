import apiv3 from '@growi/sdk-typescript/v3';
import type { FastMCP } from 'fastmcp';
import type { Mock } from 'vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAddInlineCommentTool } from './register.js';

vi.mock('@growi/sdk-typescript/v3', () => ({
  default: {
    postInlineComments: vi.fn(),
  },
}));

// Isolates these tests from config/default.ts, which parses process.env at import time.
vi.mock('../../../commons/utils/resolve-app-name.js', () => ({
  resolveAppName: vi.fn((appName?: string) => appName ?? 'default'),
}));

const mockedPostInlineComments = apiv3.postInlineComments as unknown as Mock;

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
  registerAddInlineCommentTool(server);
  return tools[0];
};

const axiosLikeError = (status: number, data: unknown) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } });

describe('addInlineComment tool', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('creates the inline comment from a part of the page markdown and returns it', async () => {
    const inlineComment = { _id: 'ic1', quote: 'bold text' };
    mockedPostInlineComments.mockResolvedValue({ inlineComment });

    const response = JSON.parse(await registerAndGetTool().execute({ pageId: 'page1', markdownQuote: '**bold** text', comment: 'Looks good' }));

    expect(response.inlineComment).toEqual(inlineComment);
    expect(mockedPostInlineComments).toHaveBeenCalledWith({ pageId: 'page1', markdownQuote: '**bold** text', comment: 'Looks good' }, { appName: 'default' });
  });

  it('passes markdownOffset and revisionId through when given', async () => {
    mockedPostInlineComments.mockResolvedValue({ inlineComment: {} });

    await registerAndGetTool().execute({
      pageId: 'page1',
      markdownQuote: 'foo',
      markdownOffset: 0,
      revisionId: 'rev1',
      comment: 'c',
    });

    expect(mockedPostInlineComments).toHaveBeenCalledWith(
      { pageId: 'page1', markdownQuote: 'foo', markdownOffset: 0, revisionId: 'rev1', comment: 'c' },
      { appName: 'default' },
    );
  });

  it('reports the candidates of an ambiguous quote so that the caller can retry with markdownOffset', async () => {
    mockedPostInlineComments.mockRejectedValue(
      axiosLikeError(400, {
        errors: [
          {
            code: 'inline-comment-quote-ambiguous',
            message: 'The quote occurs more than once',
            args: {
              total: 2,
              candidates: [
                { offset: 4, line: 1, snippet: 'a foo b' },
                { offset: 20, line: 3, snippet: 'c foo d' },
              ],
            },
          },
        ],
      }),
    );

    const promise = registerAndGetTool().execute({ pageId: 'page1', markdownQuote: 'foo', comment: 'c' });

    await expect(promise).rejects.toThrow(/inline-comment-quote-ambiguous/);
    await expect(promise).rejects.toThrow(/"offset":20/);
  });

  it('refuses a quote longer than the API accepts without calling it', async () => {
    const promise = registerAndGetTool().execute({ pageId: 'page1', markdownQuote: 'x'.repeat(2001), comment: 'c' });

    await expect(promise).rejects.toThrow(/Invalid parameters provided/);
    expect(mockedPostInlineComments).not.toHaveBeenCalled();
  });
});
