import { Logger } from '@nestjs/common';

/**
 * Turns an unexpected error into a safe response.
 * The details (stack trace, connection strings, schema names...) go to the
 * server log only. The client just gets a generic message.
 */
export function errorResponse(logger: Logger, err: unknown) {
  logger.error(err instanceof Error ? (err.stack ?? err.message) : String(err));
  return { success: false, error: true, message: 'Something went wrong' };
}
