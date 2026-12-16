import { STORE_CONFIG } from '@/src/config/store';
import { SupportArticle } from '@/src/types';
import { simulateNetwork } from './client';

export const HELP_ARTICLES: SupportArticle[] = [
  {
    id: 'help-shipping-threshold',
    category: 'Orders & Shipping',
    title: 'Free shipping threshold and international transit times',
    summary: `Orders totaling $${STORE_CONFIG.freeShippingThreshold} or more qualify for complimentary tracked delivery.`,
    body: `Orders placed before 2:00 PM hub time ship the same business day. Standard delivery takes 2–4 business days in North America and Europe (3–5 internationally). DHL Express Priority Air delivers in 1–2 business days for $${STORE_CONFIG.expressShippingFee}.`,
  },
  {
    id: 'help-track-order',
    category: 'Orders & Shipping',
    title: 'How to track or cancel an active order',
    summary: 'Follow courier scans with your Order ID + email or cancel before dispatch begins.',
    body: 'Visit the Order Tracking page with your Order ID (e.g. LUM-2026-8412) and checkout email address. If your order is still in Confirmed or Placed status, you can cancel it directly inside My Account > Orders for an instant refund.',
  },
  {
    id: 'help-return-window',
    category: 'Returns & Refunds',
    title: '30-day return & instant exchange policy',
    summary: 'Prepaid return labels and store credit bonuses for unworn pieces.',
    body: 'Return any unworn apparel, footwear, handbags, or unopened homeware within 30 days of delivery. You can choose a refund to your original payment method (3–5 business days) or instant Lumora store credit inside our Returns Center.',
  },
  {
    id: 'help-linen-care',
    category: 'Sizing & Care',
    title: 'Caring for European flax linen and calfskin leather',
    summary: 'Cold wash settings, line drying, and vegetable-tanned leather conditioning.',
    body: 'Machine wash garment-washed flax linen on a gentle 30°C cycle with mild liquid detergent and hang dry out of harsh sunlight. Wipe full-grain leather bags with a soft dry cotton cloth and store upright inside the supplied dust bag.',
  },
  {
    id: 'help-gift-cards-loyalty',
    category: 'Gift Cards & Loyalty',
    title: 'Redeeming gift cards and Lumora Circle loyalty points',
    summary: 'Digital gift cards never expire; earn 2 points per $1 spent.',
    body: 'Apply gift card codes directly on the Payment step at checkout. Lumora Circle members earn 2 points per dollar on every order and 50 bonus points for verified reviews, redeemable at 200 points = $10 reward credit.',
  },
];

export async function getHelpArticles(query = '', category = 'All'): Promise<SupportArticle[]> {
  const q = query.trim().toLowerCase();
  const filtered = HELP_ARTICLES.filter((art) => {
    const matchCategory = category === 'All' || art.category === category;
    const matchQuery =
      !q ||
      art.title.toLowerCase().includes(q) ||
      art.summary.toLowerCase().includes(q) ||
      art.body.toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });
  return simulateNetwork(filtered, 90);
}

export async function submitContactTicket(payload: {
  name: string;
  email: string;
  topic: string;
  orderId?: string;
  message: string;
}): Promise<{ ticketId: string; receivedAt: string }> {
  const ticketId = `SUP-${Math.floor(10000 + Math.random() * 89999)}`;
  try {
    const raw = localStorage.getItem('lumora_support_tickets_v1');
    const list = raw ? JSON.parse(raw) : [];
    list.unshift({ ...payload, ticketId, createdAt: new Date().toISOString() });
    localStorage.setItem('lumora_support_tickets_v1', JSON.stringify(list));
  } catch {
    // ignore
  }
  return simulateNetwork(
    { ticketId, receivedAt: new Date().toISOString() },
    200
  );
}

export async function sendSupportChatMessage(text: string): Promise<string> {
  const lower = text.toLowerCase();
  let reply = `Thanks for reaching out. ${STORE_CONFIG.contact.replySla} (${STORE_CONFIG.contact.hours}). If your question is urgent, leave your email above and a specialist will follow up.`;
  if (lower.includes('track') || lower.includes('order')) {
    reply =
      'You can check live courier scans anytime at /track-order using your Order ID and checkout email address.';
  } else if (lower.includes('return') || lower.includes('exchange') || lower.includes('size')) {
    reply =
      'All unworn items qualify for a 30-day prepaid return or free size exchange via /returns/new.';
  } else if (lower.includes('ship') || lower.includes('delivery')) {
    reply = `Standard tracked delivery is free over $${STORE_CONFIG.freeShippingThreshold} (2–4 business days), and DHL Express arrives in 1–2 business days.`;
  }
  return simulateNetwork(reply, 320);
}
