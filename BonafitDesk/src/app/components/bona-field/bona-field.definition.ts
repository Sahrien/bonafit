export type BonaFieldControlType =
  | 'text'
  | 'email'
  | 'tel'
  | 'number'
  | 'password'
  | 'datetime-local'
  | 'date'
  | 'time'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'checkbox-group'
  | 'ranking'
  | 'fullName';

export interface BonaFieldOption {
  value: string;
  label: string;
}

export interface BonaFieldDefinition {
  key: string;
  label: string;
  type?: BonaFieldControlType;
  placeholder?: string;
  hint?: string;
  suffix?: string;
  required?: boolean;
  disabled?: boolean;
  /** Opens a calendar picker for `date` fields. The label floats instead of stacking. */
  picker?: boolean;
  /** Latest date the picker allows, as `YYYY-MM-DD`. */
  maxDate?: string;
  /** Grid span when the form uses more than one column. */
  span?: 1 | 2;
  /** Force the compact stacked-label layout on or off. Defaults to the control type. */
  compact?: boolean;
  options?: BonaFieldOption[];
  firstNameLabel?: string;
  lastNameLabel?: string;
  moveUpLabel?: string;
  moveDownLabel?: string;
  autocomplete?: string;
}

const TEXT_INPUT_TYPES: ReadonlySet<BonaFieldControlType> = new Set([
  'text',
  'email',
  'tel',
  'number',
  'password',
  'datetime-local',
  'date',
  'time',
]);

export function isBonaTextInputType(
  type: BonaFieldControlType | undefined,
): type is Exclude<
  BonaFieldControlType,
  'textarea' | 'select' | 'radio' | 'checkbox' | 'checkbox-group' | 'ranking' | 'fullName'
> {
  return TEXT_INPUT_TYPES.has(type ?? 'text');
}
