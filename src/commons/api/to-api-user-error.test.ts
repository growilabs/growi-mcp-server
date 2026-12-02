import { UserError } from 'fastmcp';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { toApiUserError } from './to-api-user-error.js';

const axiosLikeError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    config: { headers: { Authorization: 'Bearer secret-token' } },
    response: { status, data },
  });

describe('toApiUserError', () => {
  it('writes the GROWI error code and args into the message', () => {
    const error = axiosLikeError(400, {
      errors: [
        {
          code: 'inline-comment-quote-ambiguous',
          message: 'ambiguous',
          args: { total: 2, candidates: [{ offset: 3, line: 1, snippet: 'foo' }] },
        },
      ],
    });

    const userError = toApiUserError('Failed to add inline comment', error);

    expect(userError).toBeInstanceOf(UserError);
    expect(userError.message).toContain('HTTP 400');
    expect(userError.message).toContain('inline-comment-quote-ambiguous');
    expect(userError.message).toContain('"offset":3');
  });

  it('does not leak the request headers or a server stack', () => {
    const error = axiosLikeError(500, {
      errors: [{ code: null, message: 'boom', stack: 'Error: boom\n    at handler (/srv/app.js:1:1)' }],
    });

    const { message } = toApiUserError('Failed', error);

    expect(message).not.toContain('secret-token');
    expect(message).not.toContain('/srv/app.js');
  });

  it('falls back to the error message when the response is not an apiv3 error body', () => {
    const error = axiosLikeError(502, '<html>Bad Gateway</html>');

    const { message } = toApiUserError('Failed', error);

    expect(message).toBe('Failed: Request failed with status code 502');
  });

  it('reports invalid parameters with the validation details', () => {
    const result = z.object({ id: z.string() }).safeParse({});
    if (result.success) throw new Error('expected a validation error');

    const { message } = toApiUserError('Failed', result.error);

    expect(message).toContain('Invalid parameters provided');
    expect(message).toContain('"id"');
  });
});
