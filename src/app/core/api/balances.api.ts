import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { Balance } from '../models';

/** Saldos de una lista. El backend reparte líneas y envío igual que el frontend; positivo = le deben. */
@Injectable({ providedIn: 'root' })
export class BalancesApi {
  private readonly http = inject(HttpClient);

  get(listId: number) {
    return firstValueFrom(this.http.get<Balance[]>(apiUrl(`/lists/${listId}/balances`)));
  }
}
