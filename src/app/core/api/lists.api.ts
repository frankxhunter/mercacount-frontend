import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from '../config';
import { Invitation, Member, ShoppingList } from '../models';

@Injectable({ providedIn: 'root' })
export class ListsApi {
  private readonly http = inject(HttpClient);

  list() { return firstValueFrom(this.http.get<ShoppingList[]>(apiUrl('/lists'))); }
  get(id: number) { return firstValueFrom(this.http.get<ShoppingList>(apiUrl(`/lists/${id}`))); }
  create(name: string, defaultStore = 'mercadona') { return firstValueFrom(this.http.post<ShoppingList>(apiUrl('/lists'), { name, defaultStore })); }
  changeStore(id: number, defaultStore: string) {
    return firstValueFrom(this.http.patch<ShoppingList>(apiUrl(`/lists/${id}`), { defaultStore }));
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
