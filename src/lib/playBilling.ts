import { Capacitor } from '@capacitor/core';
import { NativePurchases, PURCHASE_TYPE, type Product, type Transaction } from '@capgo/native-purchases';

/**
 * Google Play Billing (solo en el APK/AAB de Android).
 *
 * Incluir este plugin agrega al manifest el permiso com.android.vending.BILLING,
 * que Play Console exige para crear productos. La tienda todavía no lo usa: los
 * packs de coins siguen en modo demo hasta que existan los productos en Play
 * Console y el backend valide los tokens de compra (cuenta de servicio + RTDN).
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

/** Productos de compra única (packs de coins) por su ID de Play Console. */
export async function getCoinProducts(productIds: string[]): Promise<Product[]> {
  const { products } = await NativePurchases.getProducts({
    productIdentifiers: productIds,
    productType: PURCHASE_TYPE.INAPP,
  });
  return products;
}

/**
 * Compra un pack de coins. El token de la transacción hay que mandarlo al backend
 * para que lo verifique con la API de Google Play y acredite los coins. El consumo
 * (para poder volver a comprar el mismo pack) lo hace el backend al acreditar, así
 * no se pierden compras si la app se cierra antes.
 */
export async function purchaseCoinProduct(productId: string, appAccountToken?: string): Promise<Transaction> {
  return NativePurchases.purchaseProduct({
    productIdentifier: productId,
    productType: PURCHASE_TYPE.INAPP,
    quantity: 1,
    appAccountToken,
    isConsumable: false,
    autoAcknowledgePurchases: false,
  });
}
