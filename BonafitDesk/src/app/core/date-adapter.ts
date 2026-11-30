import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

/**
 * Native adapter that also understands the `dd/mm/yyyy` dates Spanish users type
 * into a datepicker input. The native `Date.parse` does not accept them.
 */
@Injectable()
export class DeskDateAdapter extends NativeDateAdapter {
  override parse(value: unknown, parseFormat: unknown): Date | null {
    if (typeof value === 'string') {
      const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
      if (match) {
        const day = Number(match[1]);
        const month = Number(match[2]);
        const year = Number(match[3]);
        const date = new Date(year, month - 1, day);
        const valid =
          this.isValid(date) &&
          date.getFullYear() === year &&
          date.getMonth() === month - 1 &&
          date.getDate() === day;
        return valid ? date : null;
      }
    }
    return super.parse(value, parseFormat);
  }
}
