import { apiClient } from '../client';
import type {
  B2CShippingQuotePayload,
  DealerShippingQuotePayload,
  ShippingEstimatePayload,
  ShippingQuoteResponse,
  ShippingServiceabilityResponse,
} from '../types';

export const shippingService = {
  // POST /shipping/estimate — Delhivery rate calculation.
  estimate: (payload: ShippingEstimatePayload) =>
    apiClient.post('/shipping/estimate', payload).then((r) => r.data),

  // GET /shipping/serviceability?pincode=… — public, no auth. Always 200;
  // non-serviceable is signalled in the body, not an error status.
  serviceability: (pincode: string) =>
    apiClient
      .get<ShippingServiceabilityResponse>('/shipping/serviceability', { params: { pincode } })
      .then((r) => r.data),

  // B2C checkout shipping quote (CUSTOMER role).
  b2cCheckoutQuote: (payload: B2CShippingQuotePayload) =>
    apiClient.post<ShippingQuoteResponse>('/shipping/checkout-quote', payload).then((r) => r.data),

  // B2B dealer checkout shipping quote (DEALER role).
  dealerShippingQuote: (payload: DealerShippingQuotePayload) =>
    apiClient.post<ShippingQuoteResponse>('/dealer/shipping-quote', payload).then((r) => r.data),
};
