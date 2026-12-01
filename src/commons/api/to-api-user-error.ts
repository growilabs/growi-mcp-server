import { UserError } from 'fastmcp';
import { z } from 'zod';

type ApiV3ErrorItem = {
  readonly code?: unknown;
  readonly message?: unknown;
  readonly args?: unknown;
};

const pickApiV3Errors = (data: unknown): ApiV3ErrorItem[] | undefined => {
  if (data == null || typeof data !== 'object' || !('errors' in data) || !Array.isArray(data.errors)) {
    return undefined;
  }
  // Keep only the fields meant for the caller; GROWI may attach a server stack to an error item.
  return data.errors.map((item: ApiV3ErrorItem | null) => ({
    code: item?.code,
    message: item?.message,
    args: item?.args,
  }));
};

/**
 * Converts an error thrown while calling a GROWI apiv3 endpoint into a UserError.
 *
 * fastmcp sends only `UserError.message` to the client and drops its extras, so the GROWI
 * error code and args (which the agent needs to recover, e.g. the candidates of an ambiguous
 * quote) are written into the message itself.
 */
export const toApiUserError = (action: string, error: unknown): UserError => {
  if (error instanceof z.ZodError) {
    return new UserError(`Invalid parameters provided: ${JSON.stringify(error.errors)}`);
  }

  // Never serialize the raw error: an axios error carries the request config incl. the Authorization header.
  const response = (error as { response?: { status?: number; data?: unknown } } | null)?.response;
  const errors = pickApiV3Errors(response?.data);
  if (response != null && errors != null) {
    return new UserError(`${action} (HTTP ${response.status}): ${JSON.stringify({ errors })}`);
  }

  const message = error instanceof Error ? error.message : String(error);
  return new UserError(`${action}: ${message}`);
};
