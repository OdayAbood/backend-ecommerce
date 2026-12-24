import { UnauthorizedException } from '@nestjs/common';
import { CheckAuth } from './checkAuth.guard';

describe('CheckAuth guard', () => {
  const contextWith = (req: object) =>
    ({ switchToHttp: () => ({ getRequest: () => req }) }) as any;

  it('lets a logged in user through', () => {
    expect(new CheckAuth().canActivate(contextWith({ user: { name: 'Test User' } }))).toBe(true);
  });

  it('answers 401 Unauthorized when nobody is logged in', () => {
    expect(() => new CheckAuth().canActivate(contextWith({}))).toThrow(UnauthorizedException);
  });

  it('answers 401 Unauthorized when the user of the token no longer exists', () => {
    expect(() => new CheckAuth().canActivate(contextWith({ user: null }))).toThrow(
      UnauthorizedException,
    );
  });
});
