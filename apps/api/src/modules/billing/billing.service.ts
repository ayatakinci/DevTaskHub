import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Organization, OrganizationPlan } from '../../database/entities/organization.entity';

/**
 * Stripe billing integration.
 *
 * Architecture decision: We use Stripe's checkout session flow (not custom
 * payment forms) to avoid PCI scope — Stripe hosts the payment page, we
 * only store the subscription status in our DB.
 *
 * Webhook flow:
 *   checkout.session.completed  → activate subscription
 *   customer.subscription.updated → sync plan tier
 *   invoice.payment_failed      → mark subscription past_due
 *   customer.subscription.deleted → downgrade to FREE
 *
 * NOTE: Stripe SDK is injected dynamically to avoid import errors when
 * STRIPE_SECRET_KEY is not set (e.g., in unit tests / CI without secrets).
 */
@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private stripe: any;

  constructor(
    @InjectRepository(Organization) private orgRepo: Repository<Organization>,
    private config: ConfigService,
  ) {
    const key = this.config.get<string>('stripe.secretKey');
    if (key) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Stripe = require('stripe');
      this.stripe = new Stripe(key, { apiVersion: '2024-06-20' });
    }
  }

  async createCheckoutSession(orgId: string, plan: 'pro' | 'enterprise', successUrl: string, cancelUrl: string) {
    this.assertStripe();
    const org = await this.orgRepo.findOneOrFail({ where: { id: orgId } });

    const priceId = this.getPriceId(plan);

    const session = await this.stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      client_reference_id: orgId,
      customer_email: undefined,
      metadata: { organizationId: orgId, plan },
    });

    return { checkoutUrl: session.url, sessionId: session.id };
  }

  async createBillingPortalSession(orgId: string, returnUrl: string) {
    this.assertStripe();
    const org = await this.orgRepo.findOneOrFail({ where: { id: orgId } });

    if (!org['stripeCustomerId']) {
      throw new BadRequestException('No Stripe customer associated with this organization');
    }

    const session = await this.stripe.billingPortal.sessions.create({
      customer: org['stripeCustomerId'],
      return_url: returnUrl,
    });

    return { portalUrl: session.url };
  }

  async handleWebhook(rawBody: Buffer, signature: string): Promise<void> {
    this.assertStripe();
    const webhookSecret = this.config.get<string>('stripe.webhookSecret');

    let event: any;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      throw new BadRequestException(`Webhook signature verification failed: ${err.message}`);
    }

    switch (event.type) {
      case 'checkout.session.completed':
        await this.handleCheckoutCompleted(event.data.object);
        break;
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object);
        break;
      case 'invoice.payment_failed':
        await this.handlePaymentFailed(event.data.object);
        break;
      case 'customer.subscription.deleted':
        await this.handleSubscriptionCancelled(event.data.object);
        break;
      default:
        this.logger.log(`Unhandled Stripe event: ${event.type}`);
    }
  }

  private async handleCheckoutCompleted(session: any): Promise<void> {
    const orgId: string = session.metadata?.organizationId;
    const plan: string = session.metadata?.plan;
    if (!orgId) return;

    await this.orgRepo.update(orgId, {
      plan: plan === 'enterprise' ? OrganizationPlan.ENTERPRISE : OrganizationPlan.PRO,
    });
    this.logger.log(`Org ${orgId} upgraded to ${plan}`);
  }

  private async handleSubscriptionUpdated(subscription: any): Promise<void> {
    const orgId = subscription.metadata?.organizationId;
    if (!orgId) return;

    const status = subscription.status;
    this.logger.log(`Subscription updated for org ${orgId}: ${status}`);
    // In full impl: sync subscription status to org for feature gating
  }

  private async handlePaymentFailed(invoice: any): Promise<void> {
    this.logger.warn(`Payment failed for customer ${invoice.customer}`);
    // In full impl: send dunning email, flag org as past_due, restrict features
  }

  private async handleSubscriptionCancelled(subscription: any): Promise<void> {
    const orgId = subscription.metadata?.organizationId;
    if (!orgId) return;

    await this.orgRepo.update(orgId, { plan: OrganizationPlan.FREE });
    this.logger.log(`Org ${orgId} downgraded to FREE after cancellation`);
  }

  private getPriceId(plan: 'pro' | 'enterprise'): string {
    const ids = {
      pro: this.config.get<string>('stripe.proPriceId') ?? 'price_pro_placeholder',
      enterprise: this.config.get<string>('stripe.enterprisePriceId') ?? 'price_enterprise_placeholder',
    };
    return ids[plan];
  }

  private assertStripe(): void {
    if (!this.stripe) {
      throw new BadRequestException('Stripe is not configured (STRIPE_SECRET_KEY not set)');
    }
  }
}
