import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideDeskTranslate } from '../../core/i18n/provide-desk-translate';
import { ClientUserDto } from '../../models/client-user.dto';
import { CLIENTS_LITERALS } from './clients.literals';
import { ClientUserDialogComponent } from './client-user-dialog.component';

const USER: ClientUserDto = {
  id: 'user-c',
  clientId: 'client-1',
  email: 'marina.lopez@example.com',
  displayName: 'Marina Lopez',
  role: 'client',
  mustChangePassword: true,
  temporaryPassword: 'TempPass1',
};

describe('ClientUserDialogComponent', () => {
  let fixture: ComponentFixture<ClientUserDialogComponent>;
  let dialogRef: jasmine.SpyObj<MatDialogRef<ClientUserDialogComponent>>;
  let writeText: jasmine.Spy;

  beforeEach(async () => {
    dialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    writeText = jasmine.createSpy('writeText').and.resolveTo();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    await TestBed.configureTestingModule({
      imports: [ClientUserDialogComponent],
      providers: [
        provideNoopAnimations(),
        provideDeskTranslate(),
        { provide: MAT_DIALOG_DATA, useValue: USER },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientUserDialogComponent);
    fixture.detectChanges();
  });

  it('shows the account details with the password hidden', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain(CLIENTS_LITERALS.userDialogTitle);
    expect(text).toContain(USER.displayName);
    expect(text).toContain(USER.email);
    expect(text).not.toContain(USER.temporaryPassword);
    expect(text).toContain('•'.repeat(USER.temporaryPassword.length));
  });

  it('reveals and hides the password', () => {
    const component = fixture.componentInstance;
    component.onTogglePassword();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(USER.temporaryPassword);

    component.onTogglePassword();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain(USER.temporaryPassword);
  });

  it('copies the password and confirms it', async () => {
    const component = fixture.componentInstance;
    await component.onCopyPassword();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith(USER.temporaryPassword);
    expect(fixture.nativeElement.textContent).toContain(CLIENTS_LITERALS.copied);
  });

  it('closes the dialog', () => {
    fixture.componentInstance.onClose();
    expect(dialogRef.close).toHaveBeenCalled();
  });
});
