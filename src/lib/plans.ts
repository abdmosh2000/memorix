/** Keep FREE_LETTER_LIMIT in sync with public.free_letter_limit() in the migration. */
export const FREE_LETTER_LIMIT = 25;

export const KEEPSAKE_PRICE: string =
  (import.meta.env.VITE_KEEPSAKE_PRICE as string | undefined) ?? '£39';

export type Plan = 'free' | 'keepsake';

export const PLANS = [
  {
    id: 'free' as const,
    name: 'Free',
    price: '£0',
    priceNote: 'per wedding',
    features: [
      `Up to ${FREE_LETTER_LIMIT} letters`,
      'Written letters',
      'QR table card to print',
      'Email on opening day',
    ],
  },
  {
    id: 'keepsake' as const,
    name: 'Keepsake',
    price: KEEPSAKE_PRICE,
    priceNote: 'once, per wedding',
    features: [
      'Unlimited letters',
      'Photos, voice messages and videos',
      'QR table card to print',
      'Email on opening day',
    ],
  },
];
