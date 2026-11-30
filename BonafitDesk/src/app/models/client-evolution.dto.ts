export interface ClientEvolutionPhotoDto {
  id: string;
  url: string;
  createdAt: string;
}

export interface ClientEvolutionDto {
  id: string;
  clientId: string;
  date: string;
  weightKg: number | null;
  bodyFatPercent: number | null;
  muscleMassPercent: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  calfCm: number | null;
  notes: string;
  photos: ClientEvolutionPhotoDto[];
  createdAt: string;
  updatedAt: string;
}

export type ClientEvolutionWriteDto = Omit<
  ClientEvolutionDto,
  'id' | 'clientId' | 'photos' | 'createdAt' | 'updatedAt'
>;
