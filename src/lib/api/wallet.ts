import { apiRequest } from '../apiClient';
import type { CoinPack, LedgerEntry } from '../../types';

export function getWallet() {
  return apiRequest<{ balance: number; dailyBonusAvailable: boolean }>('/wallet');
}

export function claimDailyBonus() {
  return apiRequest<{ granted: boolean; amount: number; balance: number }>('/wallet/daily-bonus', {
    method: 'POST',
  });
}

export function getLedger(cursor?: string) {
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  return apiRequest<{ entries: LedgerEntry[] }>(`/wallet/history${qs}`);
}

export function listCoinPacks() {
  return apiRequest<CoinPack[]>('/wallet/packs');
}

export type GooglePlayVerifyResult = {
  status: 'credited' | 'already_credited' | 'pending';
  coins: number;
  balance: number;
};

/** El backend verifica la compra con Google Play, acredita los coins una sola vez y la consume. */
export function verifyGooglePlayPurchase(productId: string, purchaseToken: string) {
  return apiRequest<GooglePlayVerifyResult>('/wallet/google-play/verify', {
    method: 'POST',
    body: { productId, purchaseToken },
  });
}

export function redeemCode(code: string) {
  return apiRequest<{ amount: number; balance: number }>('/wallet/redeem', { method: 'POST', body: { code } });
}
