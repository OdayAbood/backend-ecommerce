import { Test, TestingModule } from '@nestjs/testing';
import { UserController } from './user.controller';
import { UserService } from './user.service';

describe('UserController - session cookie', () => {
  let controller: UserController;

  const userService = { signInUser: jest.fn(), signUpUser: jest.fn() };
  const credentials = { email: 'a@b.co', password: 'Password123!' };

  const fakeResponse = () => ({
    cookie: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  });

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [{ provide: UserService, useValue: userService }],
    }).compile();

    controller = module.get<UserController>(UserController);
  });

  it('sets the jwt cookie as httpOnly and sameSite lax', async () => {
    userService.signInUser.mockResolvedValue({ success: true, token: 'signed-token' });
    const res = fakeResponse();

    await controller.signInUser(credentials, res as any, {} as any);

    expect(res.cookie).toHaveBeenCalledWith(
      'jwt',
      'signed-token',
      expect.objectContaining({ httpOnly: true, sameSite: 'lax' }),
    );
  });

  it('marks the cookie secure in production', async () => {
    userService.signInUser.mockResolvedValue({ success: true, token: 'signed-token' });
    const res = fakeResponse();
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      await controller.signInUser(credentials, res as any, {} as any);
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }

    expect(res.cookie).toHaveBeenCalledWith(
      'jwt',
      'signed-token',
      expect.objectContaining({ secure: true }),
    );
  });

  it('does not set a cookie when the login fails', async () => {
    userService.signInUser.mockResolvedValue({ success: false, message: 'wrong' });
    const res = fakeResponse();

    await controller.signInUser(credentials, res as any, {} as any);

    expect(res.cookie).not.toHaveBeenCalled();
  });
});
