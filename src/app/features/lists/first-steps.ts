import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrdersApi } from '../../core/api/orders.api';
import { Storage } from '../../core/storage/key-value-store';

const key = (owner: number) => `profile.${owner}.firstSteps`;

export async function beginFirstSteps(storage: Storage, owner: number, list: number) {
  try {
    if (await storage.get(key(owner)) !== 'done') await storage.set(key(owner), String(list));
  } catch { /* La guía es opcional, incluso sin almacenamiento. */ }
}

@Component({
  selector: 'mc-first-steps',
  imports: [RouterLink],
  template: `
    @if (visible()) {
      <details>
        <summary>Primeros pasos · {{ 1 + (hasItems() ? 1 : 0) + (compared() ? 1 : 0) }} de 4</summary>
        <ol>
          <li>✓ Lista creada</li>
          <li>
            @if (hasItems()) { ✓ Producto añadido }
            @else { <a [routerLink]="['/lists', list(), 'add']">Añadir el primer producto</a> }
          </li>
          <li>
            @if (compared()) { ✓ Comparador abierto }
            @else if (hasItems()) { <a [routerLink]="['/lists', list(), 'comparison']" (click)="markComparison()">Abrir el comparador</a> }
            @else { Abrir el comparador }
          </li>
          <li>
            @if (hasItems()) { <a [routerLink]="['/lists', list(), 'checkout']">Completar la primera compra</a> }
            @else { Completar la primera compra }
          </li>
        </ol>
        <div>
          @if (shared()) { ✓ Lista compartida }
          @else { <a [routerLink]="['/lists', list(), 'members']">Invitar a alguien (opcional)</a> }
        </div>
        <button type="button" class="mc-link" (click)="dismiss()">Descartar guía</button>
      </details>
    }
  `,
  styles: `
    :host:empty { display: none }
    details { padding: 0 14px; border-radius: var(--mc-radius-card); background: var(--mc-surface-2); font-size: 14px }
    summary { cursor: pointer; padding: 14px 0; font-weight: 700 }
    ol { list-style: none; padding: 0; margin: 0 }
    li,div { min-height: 34px; display: flex; align-items: center }
    a,button { padding: 12px 0; color: var(--mc-accent); font-weight: 700 }
  `,
})
export class FirstSteps implements OnInit {
  readonly owner = input.required<number>();
  readonly list = input.required<number>();
  readonly hasItems = input.required<boolean>();
  readonly shared = input.required<boolean>();
  readonly visible = signal(false);
  readonly compared = signal(false);
  private readonly storage = inject(Storage);
  private readonly orders = inject(OrdersApi);

  async ngOnInit() {
    const saved = await this.storage.get(key(this.owner())).catch(() => null);
    this.compared.set(saved === this.list() + '.compared');
    if (saved !== String(this.list()) && !this.compared()) return;
    this.visible.set(true);
    await this.checkOrders();
  }

  async checkOrders() {
    if (!this.visible()) return;
    const orders = await this.orders.list(this.list()).catch(() => []);
    if (orders.length) this.dismiss();
  }

  markComparison() {
    if (!this.visible()) return;
    this.compared.set(true);
    void this.storage.set(key(this.owner()), this.list() + '.compared').catch(() => {});
  }

  dismiss() {
    this.visible.set(false);
    void this.storage.set(key(this.owner()), 'done').catch(() => {});
  }
}
