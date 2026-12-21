
export type BookStatus = 'AVAILABLE' | 'OUT_OF_STOCK';

export interface Book {
  bookId: number;
  title: string;
  author: string;
  isbn: string;
  category: string;
  publisher: string;
  publishYear: number;
  quantity: number;
  available: number;
  description: string;
  coverImage?: string;
}

export interface BookFilter {
  keyword: string;
  category: string;
  status: string;
}
