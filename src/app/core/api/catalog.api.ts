import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { Product, ProductPage } from '../models';

@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  search(q: string, page = 0, size = 20, store = 'mercadona', suggestions = false) {
    return firstValueFrom(this.http.get<ProductPage>(apiUrl('/catalog/search'), { params: { q, page, size, store, suggestions } }));
  }
  product(id: number) { return firstValueFrom(this.http.get<Product>(apiUrl(`/catalog/products/${id}`))); }
}
