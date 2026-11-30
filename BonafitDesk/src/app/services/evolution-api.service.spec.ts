import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_PATHS, apiUrl } from '../core/api-url';
import { configureHttpClientTesting } from '../core/http-testing';
import { ClientEvolutionDto, ClientEvolutionWriteDto } from '../models/client-evolution.dto';
import { EvolutionApiService } from './evolution-api.service';

const ENTRY: ClientEvolutionDto = {
  id: 'evo-1',
  clientId: 'client-1',
  date: '2026-09-15',
  weightKg: 61.5,
  bodyFatPercent: null,
  muscleMassPercent: null,
  chestCm: null,
  waistCm: null,
  hipCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  notes: '',
  photos: [],
  createdAt: '2026-09-15T10:00:00.000Z',
  updatedAt: '2026-09-15T10:00:00.000Z',
};

const WRITE: ClientEvolutionWriteDto = {
  date: '2026-09-15',
  weightKg: 61.5,
  bodyFatPercent: null,
  muscleMassPercent: null,
  chestCm: null,
  waistCm: null,
  hipCm: null,
  armCm: null,
  thighCm: null,
  calfCm: null,
  notes: '',
};

describe('EvolutionApiService', () => {
  let api: EvolutionApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    http = configureHttpClientTesting();
    api = TestBed.inject(EvolutionApiService);
  });

  afterEach(() => {
    http.verify();
  });

  it('GET /clients/:id/evolution', async () => {
    const pending = firstValueFrom(api.getEntries('client-1'));
    http
      .expectOne({
        method: 'GET',
        url: apiUrl(API_PATHS.clients, 'client-1', API_PATHS.clientEvolution),
      })
      .flush([ENTRY]);
    expect(await pending).toEqual([ENTRY]);
  });

  it('POST /clients/:id/evolution', async () => {
    const pending = firstValueFrom(api.createEntry('client-1', WRITE));
    const req = http.expectOne({
      method: 'POST',
      url: apiUrl(API_PATHS.clients, 'client-1', API_PATHS.clientEvolution),
    });
    expect(req.request.body).toEqual(WRITE);
    req.flush(ENTRY);
    expect((await pending).id).toBe('evo-1');
  });

  it('DELETE /clients/:id/evolution/:entryId', async () => {
    const pending = firstValueFrom(api.deleteEntry('client-1', 'evo-1'));
    http
      .expectOne({
        method: 'DELETE',
        url: `${apiUrl(API_PATHS.clients, 'client-1', API_PATHS.clientEvolution)}/evo-1`,
      })
      .flush(null);
    expect(await pending).toBeNull();
  });

  it('POST photo uses FormData', async () => {
    const file = new File(['x'], 'photo.jpg', { type: 'image/jpeg' });
    const pending = firstValueFrom(api.uploadPhoto('client-1', 'evo-1', file));
    const req = http.expectOne({
      method: 'POST',
      url: `${apiUrl(API_PATHS.clients, 'client-1', API_PATHS.clientEvolution)}/evo-1/photos`,
    });
    expect(req.request.body).toBeInstanceOf(FormData);
    expect((req.request.body as FormData).get('file')).toBeTruthy();
    req.flush(ENTRY);
    expect((await pending).id).toBe('evo-1');
  });

  it('DELETE photo', async () => {
    const pending = firstValueFrom(api.deletePhoto('client-1', 'evo-1', 'photo-1'));
    http
      .expectOne({
        method: 'DELETE',
        url: `${apiUrl(API_PATHS.clients, 'client-1', API_PATHS.clientEvolution)}/evo-1/photos/photo-1`,
      })
      .flush(ENTRY);
    expect((await pending).id).toBe('evo-1');
  });
});
