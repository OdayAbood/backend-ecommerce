import { ValidationPipe } from '@nestjs/common';

/**
 * The one place where input validation is configured.
 *  - whitelist: properties without a validation rule are removed
 *  - forbidNonWhitelisted: ...and the request is refused if the client sent them
 *  - transform: the body becomes an instance of the DTO class
 */
export function buildValidationPipe() {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
}
