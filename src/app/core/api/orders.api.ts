import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { NewOrder, Order } from '../models';

/**
 * Pedidos de una lista. El backend cobra las líneas marcadas, quita los puntuales y reprograma los recurrentes;
 * después emite el cambio por WebSocket para que el resto de miembros lo vea al instante.
 */
@Injectable({ providedIn: 'root' })
export class OrdersApi {
  private readonly http = inject(HttpClient);

  list(listId: number) {
    return firstValueFrom(this.http.get<Order[]>(apiUrl(`/lists/${listId}/orders`)));
  }

  create(listId: number, body: NewOrder) {
    return firstValueFrom(this.http.post<Order>(apiUrl(`/lists/${listId}/orders`), body));
  }
}
