import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { User } from '../../database/entities/user.entity';
import { RefreshToken } from '../../database/entities/refresh-token.entity';

// ─── Helpers ────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    email: 'test@example.com',
    passwordHash: '$2b$12$hashed',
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
    save: jest.fn(async (entity) => entity),
    update: jest.fn(),
  };
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: ReturnType<typeof makeRepoMock>;
  let tokenRepo: ReturnType<typeof makeRepoMock>;
  let jwtService: { sign: jest.Mock };

  beforeEach(async () => {
    userRepo = makeRepoMock();
    tokenRepo = makeRepoMock();
    jwtService = { sign: jest.fn().mockReturnValue('signed-jwt') };

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: getRepositoryToken(RefreshToken), useValue: tokenRepo },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const map: Record<string, unknown> = {
                'jwt.accessSecret': 'test-secret',
                'jwt.refreshSecret': 'test-refresh',
                'jwt.accessExpiresIn': '15m',
              };
              return map[key];
            }),
          },
        },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  // ── register ──────────────────────────────────────────────────────────────

  describe('register', () => {
    it('creates user and returns token pair when email is new', async () => {
      userRepo.findOne.mockResolvedValue(null);
      userRepo.save.mockResolvedValue(makeUser());
      tokenRepo.save.mockResolvedValue({});

      const result = await service.register({
        email: 'new@example.com',
        password: 'password123',
        firstName: 'Bob',
        lastName: 'Jones',
      });

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe('new@example.com');
    });

    it('throws ConflictException when email already exists', async () => {
      userRepo.findOne.mockResolvedValue(makeUser());

      await expect(
        service.register({ email: 'test@example.com', password: 'pass', firstName: 'A', lastName: 'B' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ── login ─────────────────────────────────────────────────────────────────

  describe('login', () => {
    it('throws UnauthorizedException when user not found', async () => {
      userRepo.findOne.mockResolvedValue(null);

      await expect(
        service.login({ email: 'ghost@example.com', password: 'irrelevant' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password does not match', async () => {
      userRepo.findOne.mockResolvedValue(makeUser({ passwordHash: await bcrypt.hash('correct', 10) }));

      await expect(
        service.login({ email: 'test@example.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('returns token pair on valid credentials', async () => {
      const hash = await bcrypt.hash('correct', 10);
      userRepo.findOne.mockResolvedValue(makeUser({ passwordHash: hash }));
      tokenRepo.save.mockResolvedValue({});

      const result = await service.login({ email: 'test@example.com', password: 'correct' });

      expect(result).toHaveProperty('accessToken', 'signed-jwt');
      expect(result).toHaveProperty('refreshToken');
    });
  });

  // ── refresh ───────────────────────────────────────────────────────────────

  describe('refresh', () => {
    it('throws UnauthorizedException for unknown token hash', async () => {
      tokenRepo.findOne.mockResolvedValue(null);

      await expect(service.refresh('unknown-raw-token')).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for expired token', async () => {
      tokenRepo.findOne.mockResolvedValue({
        tokenHash: 'hash',
        isRevoked: false,
        expiresAt: new Date(Date.now() - 1000), // expired
        user: makeUser(),
      });

      await expect(service.refresh('raw-token')).rejects.toThrow(UnauthorizedException);
    });

    it('rotates refresh token on valid input', async () => {
      const user = makeUser();
      tokenRepo.findOne.mockResolvedValue({
        tokenHash: 'hash',
        isRevoked: false,
        expiresAt: new Date(Date.now() + 100_000),
        user,
      });
      tokenRepo.save.mockResolvedValue({});

      const result = await service.refresh('raw-token');

      expect(tokenRepo.save).toHaveBeenCalledTimes(2); // revoke old + create new
      expect(result).toHaveProperty('accessToken');
    });
  });
});
