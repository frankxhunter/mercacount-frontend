import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, Subject } from 'rxjs';
import { apiUrl } from '../config';
import { Invitation, Member, ShoppingList, ShoppingZone } from '../models';

@Injectable({ providedIn: 'root' })
export class ListsApi {
  private readonly http = inject(HttpClient);

  private readonly appearance = new Subject<ShoppingList>();
  readonly appearanceChanged = this.appearance.asObservable();

  list() { return firstValueFrom(this.http.get<ShoppingList[]>(apiUrl('/lists'))); }
  get(id: number) { return firstValueFrom(this.http.get<ShoppingList>(apiUrl(`/lists/${id}`))); }
  create(name: string, defaultStore = 'mercadona', emoji?: string, zone?: ShoppingZone | null) {
    return firstValueFrom(this.http.post<ShoppingList>(apiUrl('/lists'), { name, defaultStore, emoji, zone: zone ?? undefined }));
  }

  suggestEmoji(name: string) {
    return this.http.post<{ emoji: string | null }>(apiUrl('/lists/emoji-suggestion'), { name });
  }

  async changeEmoji(id: number, emoji: string) {
    const list = await firstValueFrom(this.http.patch<ShoppingList>(apiUrl(`/lists/${id}`), { emoji }));
    this.appearance.next(list);
    return list;
  }

  async refreshAppearance(id: number) {
    const list = await this.get(id);
    this.appearance.next(list);
    return list;
  }

  changeStore(id: number, defaultStore?: string, zone?: ShoppingZone | null) {
    return firstValueFrom(this.http.patch<ShoppingList>(apiUrl(`/lists/${id}`), { defaultStore, zone: zone === null ? { postalCode: '' } : zone }));
  }
  rename(id: number, name: string) { return firstValueFrom(this.http.patch<ShoppingList>(apiUrl(`/lists/${id}`), { name })); }
  remove(id: number) { return firstValueFrom(this.http.delete<void>(apiUrl(`/lists/${id}`))); }

  members(id: number) { return firstValueFrom(this.http.get<Member[]>(apiUrl(`/lists/${id}/members`))); }
  removeMember(id: number, userId: number) { return firstValueFrom(this.http.delete<void>(apiUrl(`/lists/${id}/members/${userId}`))); }
  leave(id: number) { return firstValueFrom(this.http.post<void>(apiUrl(`/lists/${id}/leave`), {})); }

  invitations(id: number) { return firstValueFrom(this.http.get<Invitation[]>(apiUrl(`/lists/${id}/invitations`))); }
  createInvitation(id: number, validDays = 7) { return firstValueFrom(this.http.post<Invitation>(apiUrl(`/lists/${id}/invitations`), { validDays })); }
  revokeInvitation(id: number, invitationId: number) { return firstValueFrom(this.http.delete<void>(apiUrl(`/lists/${id}/invitations/${invitationId}`))); }
  accept(code: string) { return firstValueFrom(this.http.post<ShoppingList>(apiUrl(`/invitations/${encodeURIComponent(code)}/accept`), {})); }
}
