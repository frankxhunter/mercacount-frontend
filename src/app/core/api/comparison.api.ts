import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { Product } from '../models';
import { S } from '../i18n/strings';

export type Policy = 'standard' | 'exact' | 'cheapest';
export type Action = 'mercadona' | 'lidl' | 'carrefour' | 'dia' | 'optimized' | 'replace';
export interface Options { stores?: string[]; policy: Policy; choices: Record<number, number>; storeChoices?: Record<number, Record<string, number>>; }
export interface Offer {
  product: Product; quantity: number; totalCents: number; perUnitCents: number;
  size: { amount: number; unit: string } | null;
}
export interface Match { status: keyof typeof S.comparison.status; selected: Offer | null; alternatives: Offer[] }
export interface Line {
  otherZone?: boolean; withinMargin?: boolean; itemId: number; original: Offer; remembered: boolean;
  match: Match; matches?: Record<string, Match>;
}
export interface Report {
  marginCents?: number; optimizedStores?: string[]; rankedStores?: string[];
  advisoryStores?: Record<string, 'national' | 'paused' | 'reference'>;
  name: string; memberCount: number; revision: string; lidlStore: string | null; compared: number; lines: Line[];
  unavailableStores?: string[]; diaPartial?: boolean; stores?: string[]; totals?: Record<string, { cents: number; count: number }>;
  originalCents: number; mercadonaCents: number; lidlCents: number; optimizedCents: number;
}

@Injectable({ providedIn: 'root' })
export class ComparisonApi {
  private readonly http = inject(HttpClient);
  preview(id: string, options: Options) {
    return firstValueFrom(this.http.post<Report>(apiUrl('/lists/' + id + '/comparison/preview'), options));
  }
  remember(id: string, line: Line, targetId: number | null, stores?: string[], destination?: string) {
    return firstValueFrom(this.http.put<void>(apiUrl('/lists/' + id + '/comparison/preference'),
      { itemId: line.itemId, sourceId: line.original.product.id, targetId, stores, destination }));
  }
  apply(id: string, revision: string, options: Options, action: Action, selected: number[]) {
    return firstValueFrom(this.http.post<{ listId: number; count: number }>(apiUrl('/lists/' + id + '/comparison/apply'),
      { revision, options, action, selected }));
  }
}
