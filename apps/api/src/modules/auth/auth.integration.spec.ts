/**
 * Integration tests for AuthService.
 *
 * These tests run against a real PostgreSQL database (devtaskhub_test).
 * They verify what unit tests cannot: actual SQL queries, DB constraints,
 * and that secrets are never stored in plaintext.
 *
 * Prerequisites:
 *   docker compose up -d postgres
 *   npm run test:integration --workspace=apps/api
 */
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { createHash } from 'crypto';
import { AuthService } from './auth.service';
import { User } from '../../database/entities/user.entity';
import { RefreshToken } from '../../database/entities/refresh-token.entity';
import { integrationDbModule, truncateAll } from '../../test/integration/db-helper';

const testConfigService = {
  get: (key: string) =>
    ({ 'jwt.accessSecret': 'int-test-secret', 'jwt.accessExpiresIn': '15m' }[key]),
};

describe('AuthService — integration', () => {
  let module: TestingModule;
  let service: AuthService;
  let ds: DataSource;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        integrationDbModule(),
        TypeOrmModule.forFeature([User, RefreshToken]),
        JwtModule.register({
          secret: 'int-test-secret',
          signOptions: { expiresIn: '15m' },
        }),
      ],
      providers: [
        AuthService,
        { provide: ConfigService, useValue: testConfigService },
      ],
    }).compile();

    service = module.get(AuthService);
    ds = module.get(DataSource);
  });

  beforeEach(() => truncateAll(ds));
  afterAll(() => module.close());

  // ── register ────────────────────────────────────────────────────────────────

  it('register — user row is persisted and password_hash contains bcrypt format', async () => {
    await service.register({
      email: 'alice@int.test',
      password: 'hunter2',
      firstName: 'Alice',
      lastName: 'Test',
    });

    const [row] = await ds.query<{ password_hash: string }[]>(
      `SELECT password_hash FROM users WHERE email = $1`,
      ['alice@int.test'],
    );

    expect(row).toBeDefined();
    expect(row.password_hash).not.toBe('hunter2');
    expect(row.password_hash).toMatch(/^\$2b\$/); // bcrypt prefix
  });

  it('register — throws ConflictException when email already exists (real unique index)', async () => {
    await service.register({
      email: 'dup@int.test',
      password: 'pw1',
      firstName: 'First',
      lastName: 'Last',
    });

    await expect(
      service.register({
        email: 'dup@int.test',
        password: 'pw2',
        firstName: 'Second',
        lastName: 'Last',
      }),
    ).rejects.toThrow(ConflictException);
  });

  // ── login ────────────────────────────────────────────────────────────────────

  it('login — returns access and refresh tokens after register + login cycle', async () => {
    await service.register({
      email: 'bob@int.test',
      password: 'correct123',
      firstName: 'Bob',
      lastName: 'T',
    });

    const result = await service.login({ email: 'bob@int.test', password: 'correct123' });

    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(result.user.email).toBe('bob@int.test');
  });

  it('login — throws UnauthorizedException for wrong password (real bcrypt.compare against DB)', async () => {
    await service.register({
      email: 'carol@int.test',
      password: 'rightpass',
      firstName: 'Carol',
      lastName: 'T',
    });

    await expect(
      service.login({ email: 'carol@int.test', password: 'wrongpass' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('login — throws UnauthorizedException for unknown email', async () => {
    await expect(
      service.login({ email: 'ghost@int.test', password: 'anything' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('login — same error message for wrong email and wrong password (no email enumeration)', async () => {
    await service.register({
      email: 'exists@int.test',
      password: 'real',
      firstName: 'E',
      lastName: 'T',
    });

    const e1 = await service.login({ email: 'missing@int.test', password: 'pw' }).catch((e) => e);
    const e2 = await service.login({ email: 'exists@int.test', password: 'wrong' }).catch((e) => e);

    expect(e1).toBeInstanceOf(UnauthorizedException);
    expect(e2).toBeInstanceOf(UnauthorizedException);
    expect(e1.message).toBe(e2.message);
  });

  // ── refresh token storage ─────────────────────────────────────────────────

  it('register — stores refresh token as SHA-256 hash, never the raw token', async () => {
    const { refreshToken } = await service.register({
      email: 'dave@int.test',
      password: 'pw',
      firstName: 'D',
      lastName: 'T',
    });

    const [row] = await ds.query<{ token_hash: string }[]>(
      `SELECT token_hash FROM refresh_tokens`,
    );

    expect(row.token_hash).not.toBe(refreshToken);
    const expectedHash = createHash('sha256').update(refreshToken).digest('hex');
    expect(row.token_hash).toBe(expectedHash);
  });

  // ── refresh token rotation ────────────────────────────────────────────────

  it('refresh — old token is revoked and a new record is created in DB', async () => {
    const { refreshToken: oldToken } = await service.register({
      email: 'eve@int.test',
      password: 'pw',
      firstName: 'E',
      lastName: 'T',
    });

    await service.refresh(oldToken);

    const rows = await ds.query<{ is_revoked: boolean }[]>(
      `SELECT is_revoked FROM refresh_tokens ORDER BY created_at ASC`,
    );

    expect(rows).toHaveLength(2);
    expect(rows[0].is_revoked).toBe(true);   // original token revoked
    expect(rows[1].is_revoked).toBe(false);  // new token active
  });

  it('refresh — rejects the same token a second time (no double-spend)', async () => {
    const { refreshToken } = await service.register({
      email: 'frank@int.test',
      password: 'pw',
      firstName: 'F',
      lastName: 'T',
    });

    await service.refresh(refreshToken);

    await expect(service.refresh(refreshToken)).rejects.toThrow(UnauthorizedException);
  });

  // ── logout ────────────────────────────────────────────────────────────────

  it('logout — revokes all active tokens for the user in DB', async () => {
    const { user } = await service.register({
      email: 'grace@int.test',
      password: 'pw',
      firstName: 'G',
      lastName: 'T',
    });
    // Create a second token via login
    await service.login({ email: 'grace@int.test', password: 'pw' });

    await service.logout(user.id);

    const rows = await ds.query<{ is_revoked: boolean }[]>(
      `SELECT is_revoked FROM refresh_tokens WHERE user_id = $1`,
      [user.id],
    );

    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.is_revoked)).toBe(true);
  });
});
