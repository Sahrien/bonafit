import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_PATHS, apiUrl } from '../core/api-url';
import { EvolutionApi } from '../core/evolution-api';
import {
  ClientEvolutionDto,
  ClientEvolutionWriteDto,
} from '../models/client-evolution.dto';

@Injectable({ providedIn: 'root' })
export class EvolutionApiService implements EvolutionApi {
  private readonly http = inject(HttpClient);

  getEntries(clientId: string): Observable<ClientEvolutionDto[]> {
    return this.http.get<ClientEvolutionDto[]>(this.baseUrl(clientId));
  }

  createEntry(
    clientId: string,
    payload: ClientEvolutionWriteDto,
  ): Observable<ClientEvolutionDto> {
    return this.http.post<ClientEvolutionDto>(this.baseUrl(clientId), payload);
  }

  updateEntry(
    clientId: string,
    entryId: string,
    payload: ClientEvolutionWriteDto,
  ): Observable<ClientEvolutionDto> {
    return this.http.put<ClientEvolutionDto>(this.entryUrl(clientId, entryId), payload);
  }

  deleteEntry(clientId: string, entryId: string): Observable<void> {
    return this.http.delete<void>(this.entryUrl(clientId, entryId));
  }

  uploadPhoto(
    clientId: string,
    entryId: string,
    file: File,
  ): Observable<ClientEvolutionDto> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http.post<ClientEvolutionDto>(
      `${this.entryUrl(clientId, entryId)}/photos`,
      body,
    );
  }

  deletePhoto(
    clientId: string,
    entryId: string,
    photoId: string,
  ): Observable<ClientEvolutionDto> {
    return this.http.delete<ClientEvolutionDto>(
      `${this.entryUrl(clientId, entryId)}/photos/${encodeURIComponent(photoId)}`,
    );
  }

  private baseUrl(clientId: string): string {
    return apiUrl(API_PATHS.clients, clientId, API_PATHS.clientEvolution);
  }

  private entryUrl(clientId: string, entryId: string): string {
    return `${this.baseUrl(clientId)}/${encodeURIComponent(entryId)}`;
  }
}
