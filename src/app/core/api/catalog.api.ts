import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { BranchDirectory, NearbyResults, Product, ProductPage } from '../models';

@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private directories = new Map<string, { postal: string; expires: number; request: Promise<BranchDirectory> }>();
  branches(store: string, postal: string) {
    const cached = this.directories.get(store);
    if (cached && cached.postal === postal && cached.expires > Date.now()) return cached.request;
    const request = firstValueFrom(this.http.get<BranchDirectory>(apiUrl('/catalog/branches'), { params: { store, ...(postal ? { postalCode: postal } : {}) } }))
      .then(data => {
        if (!data.branches?.length) throw new Error('Empty directory');
        return data;
      }).catch(e => { this.directories.delete(store); throw e; });
    this.directories.set(store, { postal, request, expires: Date.now() + 900000 });
    return request;
  }
  nearby(q: string, store: string, listId: number) {
    return firstValueFrom(this.http.get<NearbyResults>(apiUrl('/catalog/nearby'), { params: { q, store, listId } }));
  }
  search(q: string, page = 0, size = 20, store = 'mercadona', suggestions = false, listId?: number, comparisonItemId?: number) {
    return firstValueFrom(this.http.get<ProductPage>(apiUrl('/catalog/search'), { params: { q, page, size, store, suggestions, ...(listId ? { listId } : {}), ...(comparisonItemId != null && { comparisonItemId }) } }));
  }
  product(id: number) { return firstValueFrom(this.http.get<Product>(apiUrl(`/catalog/products/${id}`))); }
}
