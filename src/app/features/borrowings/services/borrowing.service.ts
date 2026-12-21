import { Injectable, signal } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Borrowing, BorrowingInput, BorrowingStatus } from '../models/borrowing.model';
import { ActionResult } from '../../../shared/models/action-result.model';
import { ApiError, ApiService } from '../../../core/services/api.service';
import { BookService, DataSource } from '../../books/services/book.service';
import { ReaderService } from '../../readers/services/reader.service';
import { addDays, todayIso } from '../../../shared/utils/date.util';

@Injectable({
  providedIn: 'root'
})
export class BorrowingService {
  private readonly storageKey = 'bookspace_borrowings_v1';

  /** Quy tắc nghiệp vụ */
  readonly maxActivePerReader = 3;
  readonly maxRenewals = 2;
  readonly maxLoanDays = 60;
  readonly renewDays = 7;

  private borrowings: Borrowing[] = this.loadBorrowings();
  private readonly borrowingsSubject = new BehaviorSubject<Borrowing[]>([...this.borrowings]);

  borrowings$: Observable<Borrowing[]> = this.borrowingsSubject.asObservable();

  readonly source = signal<DataSource>('local');

  private readonly initPromise: Promise<void>;
  private apiReady = false;

  constructor(
    private api: ApiService,
    private bookService: BookService,
    private readerService: ReaderService
  ) {
    this.initPromise = this.init();
  }

  whenReady(): Promise<void> {
    return this.initPromise;
  }

  private async init(): Promise<void> {
    if (await this.api.probe()) {
      try {
        const remote = await this.api.get<Borrowing[]>('/borrowings');
        this.apiReady = true;
        this.source.set('api');
        this.applyRemote(remote);
        return;
      } catch {
        this.apiReady = false;
      }
    }
    this.source.set('local');
  }

  async reloadFromApi(): Promise<void> {
    if (!this.apiReady) return;
    try {
      this.applyRemote(await this.api.get<Borrowing[]>('/borrowings'));
    } catch {
      // Giữ nguyên dữ liệu hiện có
    }
  }

  private applyRemote(remote: Borrowing[]): void {
    this.borrowings = remote
      .map((item) => this.normalize(item))
      .filter((item): item is Borrowing => item !== null)
      .sort((a, b) => a.borrowingId - b.borrowingId);
    this.persist(this.borrowings);
    this.borrowingsSubject.next([...this.borrowings]);
  }

  private normalize(raw: Partial<Borrowing>): Borrowing | null {
    if (!raw || typeof raw.borrowedAt !== 'string' || typeof raw.dueAt !== 'string') return null;
    return {
      borrowingId: Number(raw.borrowingId) || 0,
      readerId: Number(raw.readerId) || 0,
      readerName: String(raw.readerName ?? '').trim(),
      bookId: Number(raw.bookId) || 0,
      bookTitle: String(raw.bookTitle ?? '').trim(),
      borrowedAt: String(raw.borrowedAt).slice(0, 10),
      dueAt: String(raw.dueAt).slice(0, 10),
      returnedAt: raw.returnedAt ? String(raw.returnedAt).slice(0, 10) : null,
      renewCount: Math.max(0, Number(raw.renewCount) || 0),
      note: String(raw.note ?? '').trim()
    };
  }

  private loadBorrowings(): Borrowing[] {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
      return this.seedBorrowings();
    }

    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Borrowing[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Bỏ qua dữ liệu hỏng
    }

    const seed = this.seedBorrowings();
    this.persist(seed);
    return seed;
  }

  private persist(borrowings: Borrowing[]): void {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(borrowings));
    } catch {
      // Trình duyệt chặn localStorage — vẫn chạy trong bộ nhớ
    }
  }

  private seedBorrowings(): Borrowing[] {
    const today = todayIso();
    const d = (offset: number): string => addDays(today, offset);

    const rows: Array<[number, string, number, number, string, number, number, number | null, number, string]> = [
      [1, 'Nguyễn Minh Anh', 1, 1, 'Đắc Nhân Tâm', -1, 13, null, 0, ''],
      [2, 'Trần Gia Huy', 2, 2, 'Nhà Giả Kim', -1, 13, null, 0, ''],
      [3, 'Lê Khánh Linh', 3, 4, 'Tuổi Trẻ Đáng Giá Bao Nhiêu', -10, 4, null, 0, ''],
      [4, 'Phạm Quốc Bảo', 4, 3, 'Clean Code', -18, -4, null, 0, 'Quá hạn, cần liên hệ độc giả.'],
      [5, 'Hoàng Thu Trang', 5, 3, 'Clean Code', -20, -6, null, 1, 'Đã gia hạn 1 lần.'],
      [6, 'Đỗ Anh Tuấn', 6, 3, 'Clean Code', -15, -1, null, 0, ''],
      [7, 'Vũ Ngọc Mai', 7, 3, 'Clean Code', -2, 12, null, 0, ''],
      [8, 'Bùi Thanh Tùng', 8, 5, 'Lập Trình Java Cơ Bản', -3, 11, -1, 0, ''],
      [9, 'Nguyễn Minh Anh', 1, 6, 'Sapiens: Lược Sử Loài Người', -2, 12, -1, 0, ''],
      [10, 'Trần Gia Huy', 2, 7, 'Nhà Lãnh Đạo Không Chức Danh', -5, 9, -3, 0, ''],
      [11, 'Lê Khánh Linh', 3, 5, 'Lập Trình Java Cơ Bản', -4, 10, -2, 0, ''],
      [12, 'Phạm Quốc Bảo', 4, 8, 'Rừng Na Uy', -6, 8, -4, 0, ''],
      [13, 'Đỗ Anh Tuấn', 6, 7, 'Nhà Lãnh Đạo Không Chức Danh', 0, 14, null, 0, '']
    ];

    return rows.map(
      ([borrowingId, readerName, readerId, bookId, bookTitle, borrowOffset, dueOffset, returnedOffset, renewCount, note]) => ({
        borrowingId,
        readerId,
        readerName,
        bookId,
        bookTitle,
        borrowedAt: d(borrowOffset),
        dueAt: d(dueOffset),
        returnedAt: returnedOffset === null ? null : d(returnedOffset),
        renewCount,
        note
      })
    );
  }

  getBorrowings(): Observable<Borrowing[]> {
    return this.borrowings$;
  }

  getBorrowingById(borrowingId: number): Borrowing | undefined {
    return this.borrowings.find((item) => item.borrowingId === borrowingId);
  }

  /** Trạng thái thực tế của phiếu, suy ra từ ngày trả và hạn trả */
  getStatus(borrowing: Borrowing): BorrowingStatus {
    if (borrowing.returnedAt) return 'RETURNED';
    return borrowing.dueAt < todayIso() ? 'OVERDUE' : 'BORROWING';
  }

  isActive(borrowing: Borrowing): boolean {
    return !borrowing.returnedAt;
  }

  countActiveByReader(readerId: number): number {
    return this.borrowings.filter((item) => item.readerId === readerId && !item.returnedAt).length;
  }

  countActiveByBook(bookId: number): number {
    return this.borrowings.filter((item) => item.bookId === bookId && !item.returnedAt).length;
  }

  hasActiveLoanForBook(bookId: number): boolean {
    return this.countActiveByBook(bookId) > 0;
  }

  hasActiveLoanForReader(readerId: number): boolean {
    return this.countActiveByReader(readerId) > 0;
  }

  hasActiveLoan(readerId: number, bookId: number): boolean {
    return this.borrowings.some((item) => item.readerId === readerId && item.bookId === bookId && !item.returnedAt);
  }

  async createBorrowing(input: BorrowingInput): Promise<ActionResult> {
    await this.initPromise;
    await this.bookService.whenReady();
    await this.readerService.whenReady();

    if (this.apiReady) {
      try {
        await this.api.post<Borrowing>('/borrowings', input);
        await Promise.all([this.reloadFromApi(), this.bookService.reloadFromApi()]);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể tạo phiếu mượn trên máy chủ.') };
      }
    }

    const today = todayIso();
    const reader = this.readerService.getReaderById(Number(input.readerId));
    if (!reader) return { ok: false, error: 'Vui lòng chọn độc giả.' };
    if (reader.status !== 'ACTIVE') {
      return { ok: false, error: `Thẻ của ${reader.name} đang tạm khóa, không thể mượn sách.` };
    }

    const book = this.bookService.getBookById(Number(input.bookId));
    if (!book) return { ok: false, error: 'Vui lòng chọn sách.' };
    if (book.available <= 0) {
      return { ok: false, error: `"${book.title}" đã hết trong kho, không thể cho mượn.` };
    }

    if (!input.dueAt) return { ok: false, error: 'Vui lòng chọn hạn trả.' };
    if (input.dueAt <= today) return { ok: false, error: 'Hạn trả phải sau ngày mượn (hôm nay).' };
    if (input.dueAt > addDays(today, this.maxLoanDays)) {
      return { ok: false, error: `Hạn trả tối đa ${this.maxLoanDays} ngày kể từ hôm nay.` };
    }

    if (this.countActiveByReader(reader.readerId) >= this.maxActivePerReader) {
      return { ok: false, error: `Mỗi độc giả chỉ được mượn tối đa ${this.maxActivePerReader} cuốn cùng lúc.` };
    }
    if (this.hasActiveLoan(reader.readerId, book.bookId)) {
      return { ok: false, error: 'Độc giả đang mượn cuốn sách này, hãy trả trước khi mượn lại.' };
    }

    const adjusted = await this.bookService.adjustAvailable(book.bookId, -1);
    if (!adjusted) return { ok: false, error: 'Không thể cập nhật tồn kho sách.' };

    const borrowing: Borrowing = {
      borrowingId: this.getNextId(),
      readerId: reader.readerId,
      readerName: reader.name,
      bookId: book.bookId,
      bookTitle: book.title,
      borrowedAt: today,
      dueAt: input.dueAt,
      returnedAt: null,
      renewCount: 0,
      note: input.note.trim()
    };

    this.borrowings = [...this.borrowings, borrowing];
    this.updateBorrowings();
    return { ok: true };
  }

  async returnBook(borrowingId: number): Promise<ActionResult> {
    await this.initPromise;
    await this.bookService.whenReady();

    if (this.apiReady) {
      try {
        await this.api.post<Borrowing>(`/borrowings/${borrowingId}/return`, {});
        await Promise.all([this.reloadFromApi(), this.bookService.reloadFromApi()]);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể ghi nhận trả sách trên máy chủ.') };
      }
    }

    const borrowing = this.getBorrowingById(borrowingId);
    if (!borrowing) return { ok: false, error: 'Không tìm thấy phiếu mượn.' };
    if (borrowing.returnedAt) return { ok: false, error: 'Phiếu này đã được trả trước đó.' };

    const updated: Borrowing = { ...borrowing, returnedAt: todayIso() };
    await this.bookService.adjustAvailable(borrowing.bookId, 1);
    this.borrowings = this.borrowings.map((item) => (item.borrowingId === borrowingId ? updated : item));
    this.updateBorrowings();
    return { ok: true };
  }

  async renewBorrowing(borrowingId: number): Promise<ActionResult> {
    await this.initPromise;

    if (this.apiReady) {
      try {
        await this.api.post<Borrowing>(`/borrowings/${borrowingId}/renew`, {});
        await this.reloadFromApi();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể gia hạn phiếu trên máy chủ.') };
      }
    }

    const borrowing = this.getBorrowingById(borrowingId);
    if (!borrowing) return { ok: false, error: 'Không tìm thấy phiếu mượn.' };
    if (borrowing.returnedAt) return { ok: false, error: 'Phiếu này đã được trả, không thể gia hạn.' };
    if (borrowing.dueAt < todayIso()) return { ok: false, error: 'Phiếu đã quá hạn, không thể gia hạn — hãy trả sách.' };
    if (borrowing.renewCount >= this.maxRenewals) {
      return { ok: false, error: `Mỗi phiếu chỉ được gia hạn tối đa ${this.maxRenewals} lần.` };
    }

    const updated: Borrowing = {
      ...borrowing,
      dueAt: addDays(borrowing.dueAt, this.renewDays),
      renewCount: borrowing.renewCount + 1
    };

    this.borrowings = this.borrowings.map((item) => (item.borrowingId === borrowingId ? updated : item));
    this.updateBorrowings();
    return { ok: true };
  }

  async deleteBorrowing(borrowingId: number): Promise<ActionResult> {
    await this.initPromise;
    await this.bookService.whenReady();

    if (this.apiReady) {
      try {
        await this.api.delete<unknown>(`/borrowings/${borrowingId}`);
        await Promise.all([this.reloadFromApi(), this.bookService.reloadFromApi()]);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể xóa phiếu mượn trên máy chủ.') };
      }
    }

    const borrowing = this.getBorrowingById(borrowingId);
    if (!borrowing) return { ok: false, error: 'Không tìm thấy phiếu mượn.' };

    if (!borrowing.returnedAt) {
      await this.bookService.adjustAvailable(borrowing.bookId, 1);
    }

    this.borrowings = this.borrowings.filter((item) => item.borrowingId !== borrowingId);
    this.updateBorrowings();
    return { ok: true };
  }

  private updateBorrowings(): void {
    const snapshot = [...this.borrowings];
    this.persist(snapshot);
    this.borrowingsSubject.next(snapshot);
  }

  private getNextId(): number {
    return this.borrowings.length > 0 ? Math.max(...this.borrowings.map((b) => b.borrowingId)) + 1 : 1;
  }

  private errorMessage(error: unknown, fallback: string): string {
    return error instanceof ApiError && error.message ? error.message : fallback;
  }
}
