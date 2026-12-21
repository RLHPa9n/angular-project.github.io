export type BorrowingStatus = 'BORROWING' | 'OVERDUE' | 'RETURNED';

export interface Borrowing {
  borrowingId: number;
  readerId: number;
  readerName: string;
  bookId: number;
  bookTitle: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
  renewCount: number;
  note: string;
}

export interface BorrowingInput {
  readerId: number;
  bookId: number;
  dueAt: string;
  note: string;
}

export function borrowingCode(borrowingId: number): string {
  return `PM-${String(borrowingId).padStart(4, '0')}`;
}
