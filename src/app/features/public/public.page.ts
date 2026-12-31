import { AuthService } from '../../core/auth/auth.service';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { McLogo } from '../../shared/components';

@Component({
  imports: [IonContent, RouterLink, McLogo],
  templateUrl: './public.page.html',
  styleUrl: './public.page.scss',
})
export class PublicPage {
  protected readonly auth = inject(AuthService);
  protected readonly page = inject(ActivatedRoute).snapshot.data['page'];
}
