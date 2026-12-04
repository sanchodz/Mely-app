import { Capacitor } from '@capacitor/core';
import { NativePurchases, PURCHASE_TYPE, type Transaction } from '@capgo/native-purchases';

/**
 * Google Play Billing (solo en el APK/AAB de Android).
 *
 * Los packs de coins son productos consumibles de Play Console (findy_coins_500, …). La app compra
 * con Play y manda el purchaseToken al backend, que verifica la compra con la API de Google Play,
 * acredita los coins una sola vez y la consume para que se pueda volver a comprar. La app nunca
 * acredita ni consume por su cuenta.
 */

export function isPlayBillingPlatform(): boolean {
  return Capacitor.getPlatform() === 'android';
}

export async function isPlayBillingAvailable(): Promise<boolean> {
  if (!isPlayBillingPlatform()) return false;
  try {
    const { isBillingSupported } = await NativePurchases.isBillingSupported();
    return isBillingSupported;
  } catch {
    return false;
  }
}

/** Precio localizado de cada producto ("ARS 4.999,00"), por ID de Play Console. */
export async function getLocalizedPrices(productIds: string[]): Promise<Record<string, string>> {
  const { products } = await NativePurchases.getProducts({
    productIdentifiers: productIds,
    productType: PURCHASE_TYPE.INAPP,
  });
  return Object.fromEntries(products.map((p) => [p.identifier, p.priceString]));
}

export class PlayPurchaseCancelled extends Error {
  constructor() {
    super('Compra cancelada');
    this.name = 'PlayPurchaseCancelled';
  }
}

/**
 * Abre la hoja de pago de Play. userId va como obfuscatedAccountId: el backend lo usa para no
 * acreditar la compra a otra cuenta y para acreditarla por RTDN si la app se cierra antes de avisar.
 */
export async function purchaseCoinProduct(productId: string, userId: string): Promise<Transaction> {
  try {
    return await NativePurchases.purchaseProduct({
      productIdentifier: productId,
      productType: PURCHASE_TYPE.INAPP,
      quantity: 1,
      appAccountToken: userId,
      isConsumable: false,
      autoAcknowledgePurchases: false,
    });
  } catch (err: any) {
    const text = `${err?.code ?? ''} ${err?.message ?? ''}`;
    if (/USER_CANCELED|cancel/i.test(text)) throw new PlayPurchaseCancelled();
    throw err;
  }
}

/** Compras hechas en Play que todavía no se consumieron (el backend no llegó a acreditarlas). */
export async function getUnconsumedPurchases(): Promise<{ productId: string; purchaseToken: string }[]> {
  const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
  return purchases
    // Purchase.PurchaseState de Play Billing: 1 = comprada (2 = pendiente de pago).
    .filter((p) => p.purchaseToken && p.productIdentifier && p.purchaseState === '1')
    .map((p) => ({ productId: p.productIdentifier, purchaseToken: p.purchaseToken! }));
}
