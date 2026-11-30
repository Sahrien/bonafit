export type ClientSex = 'female' | 'male' | 'other';

export interface ClientDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthdate: string | null;
  sex: ClientSex | null;
  notes: string;
  instantConfirm: boolean;
  temporaryPassword?: string | null;
}

export type ClientWriteDto = Omit<ClientDto, 'id' | 'temporaryPassword'>;
