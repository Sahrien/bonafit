import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs/operators';
import { EvolutionComponent } from './evolution.component';

@Component({
  selector: 'app-admin-evolution',
  standalone: true,
  imports: [EvolutionComponent],
  template: '<app-client-evolution [clientId]="clientId()" mode="admin" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminEvolutionComponent {
  private readonly route = inject(ActivatedRoute);
  readonly clientId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );
}
