import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { injectAuthSession } from '../../core/auth/inject-auth-session';
import { EvolutionComponent } from './evolution.component';

@Component({
  selector: 'app-portal-evolution',
  standalone: true,
  imports: [EvolutionComponent],
  template: '<app-client-evolution [clientId]="clientId()" mode="client" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortalEvolutionComponent {
  private readonly authSession = injectAuthSession();
  readonly clientId = computed(() => this.authSession.session()?.user.clientId ?? '');
}
