import {
  Controller,
  Post,
  Get,
  Body,
  Headers,
  Param,
  Req,
  UseGuards,
  RawBodyRequest,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsEnum, IsUrl } from 'class-validator';
import { Request } from 'express';
import { BillingService } from './billing.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';

class CreateCheckoutDto {
  @IsEnum(['pro', 'enterprise'])
  plan: 'pro' | 'enterprise';

  @IsUrl()
  successUrl: string;

  @IsUrl()
  cancelUrl: string;
}

@ApiTags('Billing')
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Post('organizations/:orgId/checkout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create Stripe checkout session for plan upgrade' })
  createCheckout(
    @Param('orgId', ParseUuidPipe) orgId: string,
    @Body() dto: CreateCheckoutDto,
  ) {
    return this.billingService.createCheckoutSession(orgId, dto.plan, dto.successUrl, dto.cancelUrl);
  }

  @Post('organizations/:orgId/portal')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create Stripe billing portal session for subscription management' })
  createPortal(
    @Param('orgId', ParseUuidPipe) orgId: string,
    @Body('returnUrl') returnUrl: string,
  ) {
    return this.billingService.createBillingPortalSession(orgId, returnUrl);
  }

  @Post('webhooks/stripe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stripe webhook receiver — do not call manually' })
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    await this.billingService.handleWebhook(req.rawBody, signature);
    return { received: true };
  }
}
