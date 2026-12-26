import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { Product } from '../models';
import { S } from '../i18n/strings';

export type Policy = 'standard' | 'exact' | 'cheapest';
export type Action = 'mercadona' | 'lidl' | 'optimized' | 'replace';
export interface Options { policy: Policy; choices: Record<number, number>; }
export interface Offer {
  product: Product; quantity: number; totalCents: number; perUnitCents: number;
  size: { amount: number; unit: string } | null;
}
export interface Line {
  itemId: number; original: Offer; remembered: boolean;
  match: { status: keyof typeof S.comparison.status; selected: Offer | null; alternatives: Offer[] };
}
export interface Report {
  name: string; memberCount: number; revision: string; lidlStore: string; compared: number; lines: Line[];
  originalCents: number; mercadonaCents: number; lidlCents: number; optimizedCents: number;
}

@Injectable({ providedIn: 'root' })
export class ComparisonApi {
  private readonly http = inject(HttpClient);
  preview(id: string, options: Options) {
    return firstValueFrom(this.http.post<Report>(apiUrl('/lists/' + id + '/comparison/preview'), options));
  }
  remember(id: string, line: Line, targetId: number | null) {
    return firstValueFrom(this.http.put<void>(apiUrl('/lists/' + id + '/comparison/preference'),
      { itemId: line.itemId, sourceId: line.original.product.id, targetId }));
  }
  apply(id: string, revision: string, options: Options, action: Action, selected: number[]) {
    return firstValueFrom(this.http.post<{ listId: number; count: number }>(apiUrl('/lists/' + id + '/comparison/apply'),
      { revision, options, action, selected }));
  }
}
