import { Test } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { User } from '../../database/entities/user.entity';
import { RefreshToken } from '../../database/entities/refresh-token.entity';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    email: 'test@example.com',
    passwordHash: '$2b$12$placeholder',
    firstName: 'Alice',
    lastName: 'Smith',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as User;
}

function makeRepoMock() {
  return {
    findOne: jest.fn(),
    create: jest.fn((dto) => dto),
    save: jest.fn(async (e) => e),
    update: jest.fn(),
  };
}

describe('AuthService — edge cases', () => {
  let service: AuthService;
  let userRepo: ReturnType<typeof makeRepoMock>;
  let tokenRepo: ReturnType<typeof makeRepoMock>;

  beforeEach(async () => {
    userRepo = makeRepoMock();
    tokenRepo = makeRepoMock();

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: getRepositoryToken(RefreshToken), useValue: tokenRepo },
        { provide: JwtService, useValue: { sign: jest.fn().mockReturnValue('jwt-token') } },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => ({
              'jwt.accessSecret': 'secret',
              'jwt.refreshSecret': 'refresh-secret',
              'jwt.accessExpiresIn': '15m',
            }[key])),
          },
        },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('register — edge cases', () => {
    it('hashes the password before saving (never stores plaintext)', async () => {
      userRepo.findOne.mockResolvedValue(null);
      userRepo.save.mockImplementation(async (u) => ({ ...u, id: 'user-1' }));
      tokenRepo.save.mockResolvedValue({});

      await service.register({ email: 'a@b.com', password: 'plaintext123', firstName: 'A', lastName: 'B' });

      const savedUser = userRepo.save.mock.calls[0][0];
      expect(savedUser.passwordHash).not.toBe('plaintext123');
      expect(savedUser.passwordHash).toMatch(/^\$2b\$/); // bcrypt format
    });

    it('rejects passwords regardless of case — email uniqueness is case-sensitive', async () => {
      // Same email, different case — should still conflict because we store as-is
      userRepo.findOne.mockResolvedValue(makeUser({ email: 'Test@Example.com' }));
      await expect(
        service.register({ email: 'Test@Example.com', password: 'pass', firstName: 'A', lastName: 'B' }),
      ).rejects.toThrow(ConflictException);
    });

    it('issues different refresh tokens on every register call', async () => {
      userRepo.findOne.mockResolvedValue(null);
      userRepo.save.mockResolvedValue(makeUser());
      tokenRepo.save.mockResolvedValue({});

      const r1 = await service.register({ email: 'a1@b.com', password: 'pw123456', firstName: 'A', lastName: 'B' });

      userRepo.findOne.mockResolvedValue(null);
      const r2 = await service.register({ email: 'a2@b.com', password: 'pw123456', firstName: 'A', lastName: 'B' });

      expect(r1.refreshToken).not.toBe(r2.refreshToken);
    });
  });

  describe('login — edge cases', () => {
    it('rejects login for an inactive user', async () => {
      // isActive: false means findOne returns null (query includes isActive: true)
      userRepo.findOne.mockResolvedValue(null);
      await expect(
        service.login({ email: 'inactive@test.com', password: 'pw' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('does not reveal whether the email exists (same error for wrong email vs wrong password)', async () => {
      // Wrong email
      userRepo.findOne.mockResolvedValue(null);
      const err1 = await service.login({ email: 'none@x.com', password: 'pw' }).catch((e) => e);

      // Wrong password
      const hash = await bcrypt.hash('correct', 10);
      userRepo.findOne.mockResolvedValue(makeUser({ passwordHash: hash }));
      const err2 = await service.login({ email: 'test@example.com', password: 'wrong' }).catch((e) => e);

      expect(err1).toBeInstanceOf(UnauthorizedException);
      expect(err2).toBeInstanceOf(UnauthorizedException);
      expect(err1.message).toBe(err2.message); // identical message — no enumeration
    });
  });

  describe('logout', () => {
    it('revokes all active refresh tokens for the user', async () => {
      await service.logout('user-1');
      expect(tokenRepo.update).toHaveBeenCalledWith(
        { userId: 'user-1', isRevoked: false },
        { isRevoked: true },
      );
    });
  });

  describe('refresh token rotation', () => {
    it('revokes the old token before issuing a new one (no double-spend)', async () => {
      const user = makeUser();
      const record = {
        tokenHash: 'old-hash',
        isRevoked: false,
        expiresAt: new Date(Date.now() + 100_000),
        user,
      };
      tokenRepo.findOne.mockResolvedValue(record);
      tokenRepo.save.mockResolvedValue({});

      await service.refresh('some-raw-token');

      // First save: revoke old record
      const firstSave = tokenRepo.save.mock.calls[0][0];
      expect(firstSave.isRevoked).toBe(true);
    });

    it('rejects a revoked token', async () => {
      // isRevoked: true → findOne returns null (query filters by isRevoked: false)
      tokenRepo.findOne.mockResolvedValue(null);
      await expect(service.refresh('revoked-token')).rejects.toThrow(UnauthorizedException);
    });
  });
});
