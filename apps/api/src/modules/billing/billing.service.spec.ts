import { Test } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { BillingService } from './billing.service';
import { Organization, OrganizationPlan } from '../../database/entities/organization.entity';

// Shared mock — all new Stripe() calls return the SAME object so tests can
// inspect and control it without worrying about which instance the service holds.
const stripeMock = {
  checkout: { sessions: { create: jest.fn() } },
  billingPortal: { sessions: { create: jest.fn() } },
  webhooks: { constructEvent: jest.fn() },
};

jest.mock('stripe', () => jest.fn().mockImplementation(() => stripeMock), { virtual: true });

function makeOrg(overrides: Partial<Organization> = {}): Organization {
  return {
    id: 'org-1',
    name: 'Test Org',
    slug: 'test-org',
    plan: OrganizationPlan.FREE,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Organization;
}

function makeOrgRepo() {
  return { findOneOrFail: jest.fn(), update: jest.fn() };
}

// Use null (not undefined) to signal "no key" — undefined triggers the default param fallback
function makeConfig(stripeKey: string | null = null) {
  const map: Record<string, unknown> = {
    'stripe.secretKey': stripeKey ?? undefined,
    'stripe.webhookSecret': 'whsec_test',
    'stripe.proPriceId': 'price_pro',
    'stripe.enterprisePriceId': 'price_enterprise',
  };
  return { get: jest.fn((key: string) => map[key]) };
}

async function buildService(stripeKey: string | null = null) {
  const orgRepo = makeOrgRepo();
  const module = await Test.createTestingModule({
    providers: [
      BillingService,
      { provide: getRepositoryToken(Organization), useValue: orgRepo },
      { provide: ConfigService, useValue: makeConfig(stripeKey) },
    ],
  }).compile();
  return { service: module.get(BillingService), orgRepo };
}

describe('BillingService', () => {
  beforeEach(() => jest.clearAllMocks());

  // ── Stripe not configured ─────────────────────────────────────────────────

  describe('when STRIPE_SECRET_KEY is not set', () => {
    it('throws BadRequestException on createCheckoutSession', async () => {
      const { service } = await buildService();
      await expect(
        service.createCheckoutSession('org-1', 'pro', 'http://ok', 'http://cancel'),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException on createBillingPortalSession', async () => {
      const { service } = await buildService();
      await expect(service.createBillingPortalSession('org-1', 'http://return')).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException on handleWebhook', async () => {
      const { service } = await buildService();
      await expect(service.handleWebhook(Buffer.from('{}'), 'sig')).rejects.toThrow(BadRequestException);
    });
  });

  // ── Stripe configured ─────────────────────────────────────────────────────

  describe('when STRIPE_SECRET_KEY is set', () => {
    it('returns a checkoutUrl and sessionId for a pro plan', async () => {
      const { service, orgRepo } = await buildService('sk_test_fake');
      orgRepo.findOneOrFail.mockResolvedValue(makeOrg());
      stripeMock.checkout.sessions.create.mockResolvedValue({ url: 'https://checkout.stripe.com/test', id: 'cs_1' });

      const result = await service.createCheckoutSession('org-1', 'pro', 'http://ok', 'http://cancel');

      expect(result.checkoutUrl).toMatch(/stripe\.com/);
      expect(result.sessionId).toBe('cs_1');
    });

    it('returns a checkoutUrl for enterprise plan', async () => {
      const { service, orgRepo } = await buildService('sk_test_fake');
      orgRepo.findOneOrFail.mockResolvedValue(makeOrg());
      stripeMock.checkout.sessions.create.mockResolvedValue({ url: 'https://checkout.stripe.com/test', id: 'cs_2' });

      const result = await service.createCheckoutSession('org-1', 'enterprise', 'http://ok', 'http://cancel');
      expect(result.checkoutUrl).toBeDefined();
    });

    it('throws BadRequestException when org has no stripeCustomerId', async () => {
      const { service, orgRepo } = await buildService('sk_test_fake');
      orgRepo.findOneOrFail.mockResolvedValue(makeOrg()); // no stripeCustomerId field

      await expect(service.createBillingPortalSession('org-1', 'http://return')).rejects.toThrow(BadRequestException);
    });

    // ── Webhook handling ────────────────────────────────────────────────────

    it('upgrades org to PRO on checkout.session.completed', async () => {
      const { service, orgRepo } = await buildService('sk_test_fake');
      stripeMock.webhooks.constructEvent.mockReturnValue({
        type: 'checkout.session.completed',
        data: { object: { metadata: { organizationId: 'org-1', plan: 'pro' } } },
      });

      await service.handleWebhook(Buffer.from('{}'), 'valid-sig');

      expect(orgRepo.update).toHaveBeenCalledWith('org-1', { plan: OrganizationPlan.PRO });
    });

    it('upgrades org to ENTERPRISE on checkout.session.completed with enterprise plan', async () => {
      const { service, orgRepo } = await buildService('sk_test_fake');
      stripeMock.webhooks.constructEvent.mockReturnValue({
        type: 'checkout.session.completed',
        data: { object: { metadata: { organizationId: 'org-1', plan: 'enterprise' } } },
      });

      await service.handleWebhook(Buffer.from('{}'), 'valid-sig');

      expect(orgRepo.update).toHaveBeenCalledWith('org-1', { plan: OrganizationPlan.ENTERPRISE });
    });

    it('downgrades org to FREE on customer.subscription.deleted', async () => {
      const { service, orgRepo } = await buildService('sk_test_fake');
      stripeMock.webhooks.constructEvent.mockReturnValue({
        type: 'customer.subscription.deleted',
        data: { object: { metadata: { organizationId: 'org-1' } } },
      });

      await service.handleWebhook(Buffer.from('{}'), 'valid-sig');

      expect(orgRepo.update).toHaveBeenCalledWith('org-1', { plan: OrganizationPlan.FREE });
    });

    it('throws BadRequestException on invalid webhook signature', async () => {
      const { service } = await buildService('sk_test_fake');
      stripeMock.webhooks.constructEvent.mockImplementation(() => {
        throw new Error('No signatures found');
      });

      await expect(service.handleWebhook(Buffer.from('{}'), 'bad-sig')).rejects.toThrow(BadRequestException);
    });

    it('handles unknown Stripe event types without throwing', async () => {
      const { service } = await buildService('sk_test_fake');
      stripeMock.webhooks.constructEvent.mockReturnValue({
        type: 'payment_intent.created',
        data: { object: {} },
      });

      await expect(service.handleWebhook(Buffer.from('{}'), 'sig')).resolves.toBeUndefined();
    });

    it('does nothing when checkout.session.completed has no organizationId metadata', async () => {
      const { service, orgRepo } = await buildService('sk_test_fake');
      stripeMock.webhooks.constructEvent.mockReturnValue({
        type: 'checkout.session.completed',
        data: { object: { metadata: {} } }, // no organizationId
      });

      await service.handleWebhook(Buffer.from('{}'), 'sig');

      expect(orgRepo.update).not.toHaveBeenCalled();
    });
  });
});
