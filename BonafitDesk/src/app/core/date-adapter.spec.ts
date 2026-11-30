import { TestBed } from '@angular/core/testing';
import { MAT_DATE_LOCALE } from '@angular/material/core';
import { DeskDateAdapter } from './date-adapter';

describe('DeskDateAdapter', () => {
  let adapter: DeskDateAdapter;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [DeskDateAdapter, { provide: MAT_DATE_LOCALE, useValue: 'es-ES' }],
    });
    adapter = TestBed.inject(DeskDateAdapter);
  });

  it('parses the dd/mm/yyyy dates users type', () => {
    const date = adapter.parse('17/04/1992', null);

    expect(date?.getFullYear()).toBe(1992);
    expect(date?.getMonth()).toBe(3);
    expect(date?.getDate()).toBe(17);
  });

  it('rejects an impossible dd/mm/yyyy date', () => {
    expect(adapter.parse('31/02/1992', null)).toBeNull();
  });
});
