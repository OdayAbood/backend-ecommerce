import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import { UserService } from './user.service';
import { User } from 'src/schemas/userSchema';
import { JwtFunction } from 'src/JWT/jwt.function';

describe('UserService - password storage', () => {
  let service: UserService;

  // Fake Mongoose model: only the methods UserService calls.
  const userModel = {
    findOne: jest.fn(),
    create: jest.fn(),
  };

  // Fake JwtFunction: we only care that it is called on a successful sign in.
  const jwtFunction = { createToken: jest.fn() };

  const plainPassword = 'Password123!';
  const newUser = {
    name: 'Test User',
    email: 'test@example.com',
    password: plainPassword,
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: JwtFunction, useValue: jwtFunction },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
  });

  describe('sign up', () => {
    beforeEach(() => {
      userModel.findOne.mockResolvedValue(null); // email is not used yet
      userModel.create.mockResolvedValue({});
    });

    it('does not store the password as plain text', async () => {
      await service.signUpUser(newUser);

      expect(userModel.create).toHaveBeenCalledTimes(1);
      const savedData = userModel.create.mock.calls[0][0];
      expect(savedData.password).not.toBe(plainPassword);
    });

    it('stores an argon2 hash that verifies against the original password', async () => {
      await service.signUpUser(newUser);

      const savedData = userModel.create.mock.calls[0][0];
      expect(savedData.password).toMatch(/^\$argon2/);
      expect(await argon2.verify(savedData.password, plainPassword)).toBe(true);
    });
  });

  describe('sign up response', () => {
    it('does not return the password (or its hash) to the client', async () => {
      userModel.findOne.mockResolvedValue(null);
      userModel.create.mockResolvedValue({
        _id: 'u1',
        name: 'Test User',
        email: 'test@example.com',
        password: 'stored-hash-value',
      });

      const result = await service.signUpUser(newUser);

      expect(result.success).toBe(true);
      expect(result).not.toHaveProperty('user.password');
      expect(JSON.stringify(result)).not.toContain('stored-hash-value');
    });
  });

  describe('sign in', () => {
    const credentials = { email: 'test@example.com', password: plainPassword };

    it('accepts the correct password', async () => {
      const storedHash = await argon2.hash(plainPassword);
      userModel.findOne.mockResolvedValue({
        _id: 'u1',
        email: credentials.email,
        password: storedHash,
      });
      jwtFunction.createToken.mockReturnValue('signed-token');

      const result = await service.signInUser(credentials);

      expect(result.success).toBe(true);
      expect(jwtFunction.createToken).toHaveBeenCalledTimes(1);
    });

    it('rejects a wrong password', async () => {
      const storedHash = await argon2.hash(plainPassword);
      userModel.findOne.mockResolvedValue({
        _id: 'u1',
        email: credentials.email,
        password: storedHash,
      });

      const result = await service.signInUser({
        email: credentials.email,
        password: 'not-the-password',
      });

      expect(result.success).toBe(false);
      expect(jwtFunction.createToken).not.toHaveBeenCalled();
    });

    it('does not accept the stored value itself as a password (pass-the-hash)', async () => {
      const storedHash = await argon2.hash(plainPassword);
      userModel.findOne.mockResolvedValue({
        _id: 'u1',
        email: credentials.email,
        password: storedHash,
      });

      const result = await service.signInUser({
        email: credentials.email,
        password: storedHash,
      });

      expect(result.success).toBe(false);
    });
  });
});
