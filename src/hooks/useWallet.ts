import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as walletApi from '../lib/api/wallet';
import type { CoinPack } from '../types';
import { getLocalizedPrices, getUnconsumedPurchases, isPlayBillingPlatform, purchaseCoinProduct } from '../lib/playBilling';

export function useWallet() {
  return useQuery({ queryKey: ['wallet'], queryFn: walletApi.getWallet });
}

export function useWalletHistory() {
  return useQuery({ queryKey: ['walletHistory'], queryFn: () => walletApi.getLedger() });
}

export function useCoinPacks() {
  return useQuery({ queryKey: ['coinPacks'], queryFn: walletApi.listCoinPacks, staleTime: Infinity });
}

function useInvalidateWallet() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['wallet'] });
    queryClient.invalidateQueries({ queryKey: ['walletHistory'] });
  };
}

/** Compra un pack con Google Play y lo hace acreditar por el backend. */
export function usePlayRecharge() {
  const invalidate = useInvalidateWallet();
  return useMutation({
    mutationFn: async ({ pack, userId }: { pack: CoinPack; userId: string }) => {
      if (!pack.googleProductId) throw new Error('Este pack no está disponible en Google Play');
      const tx = await purchaseCoinProduct(pack.googleProductId, userId);
      if (!tx.purchaseToken) throw new Error('Google Play no devolvió la compra');
      return walletApi.verifyGooglePlayPurchase(pack.googleProductId, tx.purchaseToken);
    },
    onSettled: invalidate,
  });
}

/** Precios localizados de Play para mostrar en vez del de referencia en dólares. */
export function usePlayPrices(packs: CoinPack[]) {
  const ids = packs.map((p) => p.googleProductId).filter((id): id is string => Boolean(id));
  return useQuery({
    queryKey: ['playPrices', ids],
    queryFn: () => getLocalizedPrices(ids),
    enabled: isPlayBillingPlatform() && ids.length > 0,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

/**
 * Al abrir la tienda reenvía al backend las compras que quedaron sin acreditar (la app se cerró o
 * se cortó la red después de pagar). El backend es idempotente: reenviar no duplica coins.
 */
export async function syncPendingPlayPurchases(): Promise<number> {
  if (!isPlayBillingPlatform()) return 0;
  let credited = 0;
  for (const p of await getUnconsumedPurchases()) {
    try {
      const res = await walletApi.verifyGooglePlayPurchase(p.productId, p.purchaseToken);
      if (res.status === 'credited') credited += res.coins;
    } catch {
      // Se reintenta la próxima vez que se abra la tienda; el cron del backend también la procesa.
    }
  }
  return credited;
}

export function useRedeemCode() {
  const invalidate = useInvalidateWallet();
  return useMutation({ mutationFn: walletApi.redeemCode, onSuccess: invalidate });
}

export function useClaimDailyBonus() {
  const invalidate = useInvalidateWallet();
  return useMutation({ mutationFn: walletApi.claimDailyBonus, onSuccess: invalidate });
}
