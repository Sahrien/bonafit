import { Observable } from 'rxjs';
import {
  ClientEvolutionDto,
  ClientEvolutionWriteDto,
} from '../models/client-evolution.dto';

export interface EvolutionApi {
  getEntries(clientId: string): Observable<ClientEvolutionDto[]>;
  createEntry(
    clientId: string,
    payload: ClientEvolutionWriteDto,
  ): Observable<ClientEvolutionDto>;
  updateEntry(
    clientId: string,
    entryId: string,
    payload: ClientEvolutionWriteDto,
  ): Observable<ClientEvolutionDto>;
  deleteEntry(clientId: string, entryId: string): Observable<void>;
  uploadPhoto(
    clientId: string,
    entryId: string,
    file: File,
  ): Observable<ClientEvolutionDto>;
  deletePhoto(
    clientId: string,
    entryId: string,
    photoId: string,
  ): Observable<ClientEvolutionDto>;
}
