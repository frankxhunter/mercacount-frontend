import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, Subject } from 'rxjs';
import { apiUrl } from '../config';
import { ListItem, NewItem } from '../models';

/** Artículos de una lista. La sincronización entre usuarios llega por WebSocket (RealtimeService). */
@Injectable({ providedIn: 'root' })
export class ItemsApi {
  private readonly http = inject(HttpClient);

  private readonly added = new Subject<number>();
  readonly addedToList = this.added.asObservable();

  list(listId: number) {
    return firstValueFrom(this.http.get<ListItem[]>(apiUrl(`/lists/${listId}/items`)));
  }

  async add(listId: number, _userId: number, n: NewItem) {
    const item = await firstValueFrom(this.http.post<ListItem>(apiUrl(`/lists/${listId}/items`), {
      productId: n.product.id,
      nearbyCode: n.product.nearbyCode ?? undefined,
      quantity: n.quantity,
      kind: n.kind,
      recurrence: n.recurrence,
      participantIds: n.participantIds,
    }));
    this.added.next(listId);
    return item;
  }

  update(listId: number, itemId: number,
         patch: Partial<Pick<ListItem, 'quantity' | 'kind' | 'recurrence' | 'participantIds'>>) {
    return firstValueFrom(this.http.patch<ListItem>(apiUrl(`/lists/${listId}/items/${itemId}`), patch));
  }

  /** «Añadir ya»: un recurrente programado pasa a la lista ahora, sin esperar a su fecha. */
  activateNow(listId: number, itemId: number) {
    return firstValueFrom(this.http.post<ListItem>(apiUrl(`/lists/${listId}/items/${itemId}/activate`), {}));
  }

  remove(listId: number, itemId: number) {
    return firstValueFrom(this.http.delete<void>(apiUrl(`/lists/${listId}/items/${itemId}`)));
  }

  /** Deshacer borrado: se vuelve a crear el artículo con los mismos datos. */
  async restore(listId: number, item: ListItem): Promise<void> {
    await this.add(listId, item.addedBy, {
      product: { ...item.product, nearbyCode: item.nearbyCode },
      quantity: item.quantity,
      kind: item.kind,
      recurrence: item.recurrence,
      participantIds: item.participantIds,
    });
  }
}
