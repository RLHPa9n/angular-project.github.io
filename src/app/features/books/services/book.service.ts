import { Injectable, signal } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Book } from '../models/book.model';
import { ActionResult } from '../../../shared/models/action-result.model';
import { ApiError, ApiService } from '../../../core/services/api.service';
import { getFirebaseApp, isFirestoreConfigured } from '../../../core/firebase/firebase.client';
import type { Firestore } from 'firebase/firestore';

type FirestoreModule = typeof import('firebase/firestore');

export type DataSource = 'firebase' | 'api' | 'local';

@Injectable({
  providedIn: 'root'
})
export class BookService {
  private readonly storageKey = 'bookspace_books_v2';

  private books: Book[] = this.loadBooks();
  private readonly booksSubject = new BehaviorSubject<Book[]>([...this.books]);

  books$: Observable<Book[]> = this.booksSubject.asObservable();

  /** Nguồn dữ liệu đang dùng: Firebase Firestore → NodeJS API → bộ nhớ trình duyệt */
  readonly source = signal<DataSource>('local');

  private readonly initPromise: Promise<void>;
  private apiReady = false;
  private firebaseDb: Firestore | null = null;
  private firestore: FirestoreModule | null = null;

  constructor(private api: ApiService) {
    this.initPromise = this.init();
  }

  /** Chờ bước dò nguồn dữ liệu hoàn tất (trước khi thao tác ghi) */
  whenReady(): Promise<void> {
    return this.initPromise;
  }

  private async init(): Promise<void> {
    // 1) Ưu tiên Firebase Firestore nếu đã cấu hình
    if (isFirestoreConfigured()) {
      try {
        const fs = await import('firebase/firestore');
        const db = fs.getFirestore(getFirebaseApp());
        const snapshot = await fs.getDocs(fs.collection(db, 'books'));
        let remote = snapshot.docs
          .map((item) => this.normalize(item.data() as Partial<Book>))
          .filter((item): item is Book => item !== null);

        if (remote.length === 0) {
          remote = this.seedBooks();
          await Promise.all(remote.map((book) => fs.setDoc(fs.doc(db, 'books', String(book.bookId)), { ...book })));
        }

        this.firestore = fs;
        this.firebaseDb = db;
        this.books = remote.sort((a, b) => a.bookId - b.bookId);
        this.persist(this.books);
        this.source.set('firebase');
        this.booksSubject.next([...this.books]);
        return;
      } catch {
        this.firestore = null;
        this.firebaseDb = null;
      }
    }

    // 2) Kế đến là NodeJS/Express API nếu server đang chạy
    if (await this.api.probe()) {
      try {
        const remote = await this.api.get<Book[]>('/books');
        this.apiReady = true;
        this.source.set('api');
        this.applyRemote(remote);
        return;
      } catch {
        this.apiReady = false;
      }
    }

    // 3) Cuối cùng: lưu cục bộ trong trình duyệt (chế độ demo)
    this.source.set('local');
  }

  /** Tải lại danh sách sách từ NodeJS API (sau khi phiếu mượn làm thay đổi tồn kho) */
  async reloadFromApi(): Promise<void> {
    if (!this.apiReady) return;
    try {
      const remote = await this.api.get<Book[]>('/books');
      this.applyRemote(remote);
    } catch {
      // Giữ nguyên dữ liệu hiện có nếu server tạm thời không phản hồi
    }
  }

  private applyRemote(remote: Book[]): void {
    this.books = remote.map((item) => this.normalize(item)).filter((item): item is Book => item !== null);
    this.persist(this.books);
    this.booksSubject.next([...this.books]);
  }

  // Đọc dữ liệu đã lưu (nếu có), nếu chưa có thì dùng dữ liệu mẫu
  private loadBooks(): Book[] {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
      return this.seedBooks();
    }

    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Book[];
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // Bỏ qua dữ liệu hỏng và quay về dữ liệu mẫu
    }

    const seed = this.seedBooks();
    this.persist(seed);
    return seed;
  }

  private persist(books: Book[]): void {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
      return;
    }
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(books));
    } catch {
      // Không ghi được vào localStorage (chế độ riêng tư) — vẫn chạy trong bộ nhớ
    }
  }

  private normalize(raw: Partial<Book>): Book | null {
    if (!raw || typeof raw.title !== 'string') return null;
    const quantity = Number(raw.quantity) || 0;
    const available = Math.min(quantity, Math.max(0, Number(raw.available) || 0));
    return {
      bookId: Number(raw.bookId) || 0,
      title: raw.title.trim(),
      author: String(raw.author ?? '').trim(),
      isbn: String(raw.isbn ?? '').trim(),
      category: String(raw.category ?? 'Chưa phân loại').trim() || 'Chưa phân loại',
      publisher: String(raw.publisher ?? 'Đang cập nhật').trim() || 'Đang cập nhật',
      publishYear: Number(raw.publishYear) || new Date().getFullYear(),
      quantity,
      available,
      description: String(raw.description ?? '').trim()
    };
  }

  private seedBooks(): Book[] {
    return [
      {
        bookId: 1,
        title: 'Đắc Nhân Tâm',
        author: 'Dale Carnegie',
        isbn: '9786041234567',
        category: 'Kỹ năng sống',
        publisher: 'NXB Tổng Hợp',
        publishYear: 2020,
        quantity: 8,
        available: 7,
        description: 'Nghệ thuật giao tiếp và ứng xử.'
      },
      {
        bookId: 2,
        title: 'Nhà Giả Kim',
        author: 'Paulo Coelho',
        isbn: '9780062315007',
        category: 'Tiểu thuyết',
        publisher: 'NXB Văn Học',
        publishYear: 2019,
        quantity: 6,
        available: 5,
        description: 'Hành trình theo đuổi ước mơ.'
      },
      {
        bookId: 3,
        title: 'Clean Code',
        author: 'Robert C. Martin',
        isbn: '9780132350884',
        category: 'Công nghệ',
        publisher: 'Prentice Hall',
        publishYear: 2008,
        quantity: 4,
        available: 0,
        description: 'Các nguyên tắc viết mã nguồn sạch.'
      },
      {
        bookId: 4,
        title: 'Tuổi Trẻ Đáng Giá Bao Nhiêu',
        author: 'Rosie Nguyễn',
        isbn: '9786045678901',
        category: 'Kỹ năng sống',
        publisher: 'NXB Hội Nhà Văn',
        publishYear: 2018,
        quantity: 5,
        available: 4,
        description: 'Chia sẻ về học tập và phát triển bản thân.'
      },
      {
        bookId: 5,
        title: 'Lập Trình Java Cơ Bản',
        author: 'Nguyễn Văn A',
        isbn: '9786043456789',
        category: 'Công nghệ',
        publisher: 'NXB Giáo Dục',
        publishYear: 2022,
        quantity: 4,
        available: 4,
        description: 'Giáo trình lập trình Java.'
      },
      {
        bookId: 6,
        title: 'Sapiens: Lược Sử Loài Người',
        author: 'Yuval Noah Harari',
        isbn: '9786047890123',
        category: 'Lịch sử',
        publisher: 'NXB Tri Thức',
        publishYear: 2017,
        quantity: 3,
        available: 3,
        description: 'Hành trình tiến hóa của nhân loại qua các cuộc cách mạng lớn.'
      },
      {
        bookId: 7,
        title: 'Nhà Lãnh Đạo Không Chức Danh',
        author: 'Robin Sharma',
        isbn: '9786042345678',
        category: 'Kỹ năng sống',
        publisher: 'NXB Lao Động',
        publishYear: 2019,
        quantity: 2,
        available: 1,
        description: 'Bài học về tinh thần dẫn dắt và trách nhiệm cá nhân.'
      },
      {
        bookId: 8,
        title: 'Rừng Na Uy',
        author: 'Haruki Murakami',
        isbn: '9786046789012',
        category: 'Tiểu thuyết',
        publisher: 'NXB Hội Nhà Văn',
        publishYear: 2018,
        quantity: 2,
        available: 2,
        description: 'Câu chuyện tuổi trẻ, tình yêu và những ám ảnh.'
      }
    ];
  }

  // Lấy danh sách sách
  getBooks(): Observable<Book[]> {
    return this.books$;
  }

  // Thêm sách
  async addBook(book: Omit<Book, 'bookId'>): Promise<ActionResult> {
    await this.initPromise;

    const newBook: Book = { ...book, bookId: this.getNextId() };

    if (this.firestore && this.firebaseDb) {
      try {
        await this.firestore.setDoc(
          this.firestore.doc(this.firebaseDb, 'books', String(newBook.bookId)),
          { ...newBook }
        );
      } catch {
        return { ok: false, error: 'Không thể ghi sách lên Firebase Firestore. Vui lòng kiểm tra cấu hình.' };
      }
      this.books = [...this.books, newBook];
      this.updateBooks();
      return { ok: true };
    }

    if (this.apiReady) {
      try {
        await this.api.post<Book>('/books', book);
        await this.reloadFromApi();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể thêm sách lên máy chủ.') };
      }
    }

    this.books = [...this.books, newBook];
    this.updateBooks();
    return { ok: true };
  }

  // Cập nhật sách
  async updateBook(updatedBook: Book): Promise<ActionResult> {
    await this.initPromise;

    if (this.firestore && this.firebaseDb) {
      try {
        await this.firestore.setDoc(
          this.firestore.doc(this.firebaseDb, 'books', String(updatedBook.bookId)),
          { ...updatedBook }
        );
      } catch {
        return { ok: false, error: 'Không thể cập nhật sách trên Firebase Firestore.' };
      }
      this.books = this.books.map((book) => (book.bookId === updatedBook.bookId ? updatedBook : book));
      this.updateBooks();
      return { ok: true };
    }

    if (this.apiReady) {
      try {
        await this.api.put<Book>(`/books/${updatedBook.bookId}`, updatedBook);
        await this.reloadFromApi();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể cập nhật sách trên máy chủ.') };
      }
    }

    this.books = this.books.map((book) => (book.bookId === updatedBook.bookId ? updatedBook : book));
    this.updateBooks();
    return { ok: true };
  }

  // Xóa sách
  async deleteBook(bookId: number): Promise<ActionResult> {
    await this.initPromise;

    if (this.firestore && this.firebaseDb) {
      try {
        await this.firestore.deleteDoc(this.firestore.doc(this.firebaseDb, 'books', String(bookId)));
      } catch {
        return { ok: false, error: 'Không thể xóa sách trên Firebase Firestore.' };
      }
      this.books = this.books.filter((book) => book.bookId !== bookId);
      this.updateBooks();
      return { ok: true };
    }

    if (this.apiReady) {
      try {
        await this.api.delete<unknown>(`/books/${bookId}`);
        await this.reloadFromApi();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể xóa sách trên máy chủ.') };
      }
    }

    this.books = this.books.filter((book) => book.bookId !== bookId);
    this.updateBooks();
    return { ok: true };
  }

  /**
   * Điều chỉnh số lượng sách có thể mượn (dùng khi tạo/trả phiếu mượn ở chế độ local/Firebase).
   * Trả về false nếu sách không tồn tại hoặc không đủ tồn kho để trừ.
   */
  async adjustAvailable(bookId: number, delta: number): Promise<boolean> {
    await this.initPromise;

    const existing = this.getBookById(bookId);
    if (!existing) return false;

    const nextAvailable = existing.available + delta;
    if (nextAvailable < 0 || nextAvailable > existing.quantity) return false;

    const updated: Book = { ...existing, available: nextAvailable };

    if (this.firestore && this.firebaseDb) {
      try {
        await this.firestore.setDoc(
          this.firestore.doc(this.firebaseDb, 'books', String(bookId)),
          { ...updated }
        );
      } catch {
        return false;
      }
    }

    this.books = this.books.map((book) => (book.bookId === bookId ? updated : book));
    this.updateBooks();
    return true;
  }

  // Tìm sách theo mã
  getBookById(bookId: number): Book | undefined {
    return this.books.find((book) => book.bookId === bookId);
  }

  // Cập nhật dữ liệu
  private updateBooks(): void {
    const snapshot = [...this.books];
    this.persist(snapshot);
    this.booksSubject.next(snapshot);
  }

  // Tạo mã sách tiếp theo
  private getNextId(): number {
    return this.books.length > 0 ? Math.max(...this.books.map((book) => book.bookId)) + 1 : 1;
  }

  private errorMessage(error: unknown, fallback: string): string {
    return error instanceof ApiError && error.message ? error.message : fallback;
  }
}
