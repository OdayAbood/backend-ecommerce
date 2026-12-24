import { UnauthorizedException } from '@nestjs/common';
import { Types } from 'mongoose';
import { CheckAuthMware } from './checkAuth.mware';

describe('CheckAuthMware', () => {
  const jwtFunction = { verifyToken: jest.fn() };
  const userModel = { findById: jest.fn() };

  let middleware: CheckAuthMware;
  const validId = new Types.ObjectId().toString();

  beforeEach(() => {
    jest.resetAllMocks();
    middleware = new CheckAuthMware(userModel as any, jwtFunction as any);
  });

  it('treats an expired or invalid token as anonymous instead of blocking the request', async () => {
    // This middleware runs on EVERY route, login included. If it threw here,
    // a user with an old cookie could not even log in again.
    jwtFunction.verifyToken.mockImplementation(() => {
      throw new UnauthorizedException('Token has expired');
    });
    const req: any = { headers: {}, cookies: { jwt: 'expired-token' } };
    const next = jest.fn();

    await middleware.use(req, {} as any, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toBeUndefined();
  });

  it('sets req.user when the cookie token is valid', async () => {
    jwtFunction.verifyToken.mockReturnValue({ success: true, id: validId, name: 'a@b.co' });
    userModel.findById.mockResolvedValue({ name: 'Test User' });
    const req: any = { headers: {}, cookies: { jwt: 'good-token' } };
    const next = jest.fn();

    await middleware.use(req, {} as any, next);

    expect(jwtFunction.verifyToken).toHaveBeenCalledWith('good-token');
    expect(req.user).toEqual({ name: 'Test User' });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('also accepts a Bearer token in the Authorization header', async () => {
    jwtFunction.verifyToken.mockReturnValue({ success: true, id: validId, name: 'a@b.co' });
    userModel.findById.mockResolvedValue({ name: 'Test User' });
    const req: any = { headers: { authorization: 'Bearer header-token' }, cookies: {} };

    await middleware.use(req, {} as any, jest.fn());

    expect(jwtFunction.verifyToken).toHaveBeenCalledWith('header-token');
    expect(req.user).toEqual({ name: 'Test User' });
  });

  it('does not query the database when the id inside the token is not a valid ObjectId', async () => {
    jwtFunction.verifyToken.mockReturnValue({ success: true, id: 'not-an-id', name: 'x' });
    const req: any = { headers: {}, cookies: { jwt: 'weird-token' } };
    const next = jest.fn();

    await middleware.use(req, {} as any, next);

    expect(userModel.findById).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
  });
});
