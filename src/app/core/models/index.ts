// Tipos que parten de API.md del backend (5.11 del plan).
export interface AuthResponse {
  token: string; refreshToken: string; tokenType: 'Bearer';
  expiresInMs: number; refreshExpiresInMs: number; email: string;
}
export interface Me { id: number; email: string; displayName: string | null; postalCode: string | null; lidlStoreCode?: string | null; mercadonaStoreCode?: string | null; diaStoreCode?: string | null; carrefourStoreCode?: string | null; emailVerified: boolean; googleLinked?: boolean; }
export interface ShoppingZone { postalCode: string; lidlStoreCode?: string | null; mercadonaStoreCode?: string | null; diaStoreCode?: string | null; carrefourStoreCode?: string | null; }
export interface ShoppingList { zone?: ShoppingZone | null; id: number; name: string; emoji?: string | null; defaultStore: string; createdBy: number; createdAt: string; memberCount: number; }
export interface Member { userId: number; email: string; displayName: string | null; joinedAt: string; }
export interface Invitation { id: number; code: string; link: string; expiresAt: string; revoked: boolean; }
export interface NearbyOrigin { nearbyCode?: string | null; nearbyName?: string | null; }
export interface NearbyResults {
  items: (NearbyOrigin & { product: SearchResult; distanceKm: number })[];
  pending: boolean;
  partial: boolean;
}
export interface Product extends NearbyOrigin {
  warehouseCode?: string; consultedAt?: string; validUntil?: string | null;
  id: number; externalId: string; store: string; name: string; packaging: string | null; category: string | null;
  unitPriceCents: number; referencePriceCents: number | null; referenceFormat: string | null; imageUrl: string | null;
}
export interface SearchResult extends Product { related?: boolean; favorite: boolean; }
export interface ComparisonPrice {
  size: { amount: number; unit: string };
  quantity: number; totalCents: number; perUnitCents: number;
}
export interface ProductPage { comparisonPrices?: Record<number, ComparisonPrice>; diaWarning?: "NO_DELIVERY" | "UNAVAILABLE" | null; nearbyFavorites?: NearbyResults['items']; lidlStore?: string | null; items: SearchResult[]; page: number; size: number; total: number; }

// Contratos propuestos (5.9): aún no existen en el backend.
export type RecurrenceUnit = 'day' | 'week' | 'month' | 'year';
export interface Recurrence { every: number; unit: RecurrenceUnit; }
export interface ListItem extends NearbyOrigin {
  id: number;
  product: Product;
  quantity: number;
  kind: 'once' | 'recurring';
  recurrence: Recurrence | null;
  nextAppearance: string | null;
  state: 'scheduled' | 'active';
  addedBy: number;
  participantIds: number[];
}
export interface NewItem {
  product: Product; quantity: number;
  kind: 'once' | 'recurring'; recurrence: Recurrence | null; participantIds: number[];
}
export type Shares = Record<number, number>;
export interface OrderLine { shares?: Shares; store: string; productId: number; name: string; quantity: number; unitPriceCents: number; participantIds: number[]; }
export interface Order { shippingShares?: Shares; id: number; createdAt: string; purchaseDate: string; paidBy: number; shippingCents: number; shippingParticipantIds?: number[] | null; totalCents: number; lines: OrderLine[]; }
export interface NewOrder { shippingShares?: Shares; purchaseDate: string; paidBy: number; shippingCents: number; lines: { itemId: number; quantity: number; unitPriceCents?: number; shares?: Shares }[]; }
export interface Balance { userId: number; balanceCents: number; }

export interface BranchDirectory { automatic: string | null; branches: Branch[]; }
export interface Branch {
  distanceKm: number | null;
  code: string;
  name: string;
  locality: string;
  address: string;
  postalCode: string;
}
