import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { BonaButtonComponent } from '../../components/bona-button/bona-button.component';
import { BonaDialogLayoutComponent } from '../../components/bona-dialog/bona-dialog-layout.component';
import { BonaIconButtonComponent } from '../../components/bona-icon-button/bona-icon-button.component';
import { injectI18n } from '../../core/i18n/inject-i18n';
import { ClientUserDto } from '../../models/client-user.dto';

@Component({
  selector: 'app-client-user-dialog',
  standalone: true,
  imports: [BonaDialogLayoutComponent, BonaButtonComponent, BonaIconButtonComponent],
  templateUrl: './client-user-dialog.component.html',
  styleUrl: './client-user-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientUserDialogComponent {
  readonly data = inject<ClientUserDto>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<ClientUserDialogComponent>);
  private readonly i18n = injectI18n('clients');

  get literals() {
    return this.i18n();
  }

  readonly passwordVisible = signal(false);
  readonly copied = signal(false);
  readonly passwordMask = computed(() => '•'.repeat(this.data.temporaryPassword.length));

  onTogglePassword(): void {
    this.passwordVisible.update((visible) => !visible);
  }

  async onCopyPassword(): Promise<void> {
    this.copied.set(await copyText(this.data.temporaryPassword));
  }

  onClose(): void {
    this.dialogRef.close();
  }
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the selection-based fallback.
  }
  const area = document.createElement('textarea');
  area.value = value;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(area);
  }
}
