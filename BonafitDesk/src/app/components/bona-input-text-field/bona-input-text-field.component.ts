import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  forwardRef,
  inject,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';
import { MatIconButton } from '@angular/material/button';
import { DateAdapter, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormField, MatHint, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { DeskDateAdapter } from '../../core/date-adapter';

export type BonaInputType =
  | 'text'
  | 'email'
  | 'tel'
  | 'number'
  | 'datetime-local'
  | 'date'
  | 'time'
  | 'password';

const COMPACT_INPUT_TYPES: ReadonlySet<BonaInputType> = new Set([
  'time',
  'date',
  'datetime-local',
  'number',
  'tel',
]);

let nextControlId = 0;

@Component({
  selector: 'app-bona-input-text-field',
  standalone: true,
  imports: [
    MatDatepickerModule,
    MatFormField,
    MatHint,
    MatLabel,
    MatInput,
    MatIconButton,
    MatIcon,
    MatSuffix,
  ],
  templateUrl: './bona-input-text-field.component.html',
  styleUrl: './bona-input-text-field.component.scss',
  host: {
    '[attr.data-input-type]': 'type',
    '[class.bona-input--stacked]': 'isCompact()',
    '[class.bona-input--has-suffix]': 'suffix',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => BonaInputTextFieldComponent),
      multi: true,
    },
    ...provideNativeDateAdapter(),
    { provide: DateAdapter, useClass: DeskDateAdapter },
  ],
})
export class BonaInputTextFieldComponent implements ControlValueAccessor {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly translate = inject(TranslateService);

  @Input() label = '';
  @Input() placeholder = '';
  @Input() hint = '';
  @Input() suffix = '';
  @Input() value = '';
  @Input() disabled = false;
  @Input() required = false;
  @Input() type: BonaInputType = 'text';
  /** Overrides the stacked prompt label that compact input types use by default. */
  @Input() compact: boolean | null = null;
  /** Shows a calendar picker for `date` inputs. */
  @Input() picker = false;
  /** Latest selectable date, as `YYYY-MM-DD`. */
  @Input() max = '';
  @Input() inputName = '';
  @Input() autocomplete = '';

  @Output() valueChange = new EventEmitter<string>();

  readonly revealed = signal(false);
  readonly controlId = `bona-input-${++nextControlId}`;

  private onChange: (value: string) => void = () => undefined;
  onTouched: () => void = () => undefined;

  private cachedValueIso = '';
  private cachedValueDate: Date | null = null;
  private cachedMaxIso = '';
  private cachedMaxDate: Date | null = null;

  isCompact(): boolean {
    if (this.isDatePicker()) {
      return false;
    }
    return this.compact ?? COMPACT_INPUT_TYPES.has(this.type);
  }

  isDatePicker(): boolean {
    return this.picker && this.type === 'date';
  }

  pickerValue(): Date | null {
    if (this.cachedValueIso !== this.value) {
      this.cachedValueIso = this.value;
      this.cachedValueDate = this.parseIso(this.value);
    }
    return this.cachedValueDate;
  }

  maxDateValue(): Date | null {
    if (this.cachedMaxIso !== this.max) {
      this.cachedMaxIso = this.max;
      this.cachedMaxDate = this.parseIso(this.max);
    }
    return this.cachedMaxDate;
  }

  onDatePick(value: Date | null): void {
    const next = value ? this.toIso(value) : '';
    this.value = next;
    this.valueChange.emit(next);
    this.onChange(next);
    this.onTouched();
  }

  isPassword(): boolean {
    return this.type === 'password';
  }

  inputType(): BonaInputType {
    return this.isPassword() && this.revealed() ? 'text' : this.type;
  }

  revealLabel(): string {
    return this.translate.instant(this.revealed() ? 'password.hide' : 'password.show');
  }

  toggleReveal(): void {
    this.revealed.update((visible) => !visible);
  }

  onInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value;
    this.value = next;
    this.valueChange.emit(next);
    this.onChange(next);
  }

  writeValue(value: string | null): void {
    this.value = value ?? '';
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    this.cdr.markForCheck();
  }

  private parseIso(value: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) {
      return null;
    }
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  private toIso(date: Date): string {
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }
}
