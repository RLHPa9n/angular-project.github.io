export type ReaderStatus = 'ACTIVE' | 'LOCKED';

export interface Reader {
  readerId: number;
  cardNumber: string;
  name: string;
  email: string;
  phone: string;
  joinedAt: string;
  status: ReaderStatus;
  note: string;
}

export type ReaderInput = Omit<Reader, 'readerId' | 'cardNumber' | 'joinedAt'>;

export interface ReaderDraft {
  name: string;
  email: string;
  phone: string;
  status: ReaderStatus;
  note: string;
}
