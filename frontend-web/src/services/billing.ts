import { api } from './api';

type PaidPlan = 'student' | 'pro' | 'research';
export type PlanId = PaidPlan | 'free' | 'institute';

interface Checkout {
  plan_id: PaidPlan;
  cycle: 'monthly' | 'annual';
  amount_paise: number;
}

interface Invoice extends Checkout {
  id: string;
  paid_at: string;
  expires_at: string;
}

export interface BillingSummary {
  plan_id: PlanId;
  expires_at: string | null;
  invoices: Invoice[];
  checkout_available: boolean;
  daily_messages: number;
  monthly_tokens: number;
  benefits: Partial<Record<PaidPlan, string>>;
  pending: (Checkout & { url: string }) | null;
}

export interface SalesInquiry {
  institutionName: string;
  contactPerson: string;
  email: string;
  teamSize: string;
  message: string;
}

export async function getBilling(): Promise<BillingSummary> {
  const { data } = await api.get<BillingSummary>('/billing');
  return data;
}

export async function startCheckout(plan_id: PaidPlan, cycle: Checkout['cycle']) {
  const { data } = await api.post<Checkout & { url: string }>('/billing/checkout', { plan_id, cycle });
  return data;
}

export async function verifyPayment() {
  const { data } = await api.post<BillingSummary>('/billing/verify');
  return data;
}

export async function submitInquiry(inquiry: SalesInquiry) {
  const { data } = await api.post<{ id: string }>('/billing/inquiries', inquiry);
  return data;
}
