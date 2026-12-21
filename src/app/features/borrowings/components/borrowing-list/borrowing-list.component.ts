import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { Borrowing, BorrowingStatus, borrowingCode } from '../../models/borrowing.model';
import { BorrowingService } from '../../services/borrowing.service';
import { Book } from '../../../books/models/book.model';
import { BookService, DataSource } from '../../../books/services/book.service';
import { Reader } from '../../../readers/models/reader.model';
import { ReaderService } from '../../../readers/services/reader.service';
import { ActionResult } from '../../../../shared/models/action-result.model';
import { addDays, formatDate, todayIso } from '../../../../shared/utils/date.util';

interface BorrowDraft {
  readerId: number;
  bookId: number;
  dueAt: string;
  note: string;
}

@Component({
  selector: 'app-borrowing-list',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './borrowing-list.component.html'
})
export class BorrowingListComponent implements OnInit, OnDestroy {
  borrowings: Borrowing[] = [];
  filteredBorrowings: Borrowing[] = [];
  books: Book[] = [];
  readers: Reader[] = [];

  keyword = '';
  selectedStatus = '';

  currentPage = 1;
  pageSize = 6;

  creating = false;
  draft: BorrowDraft = this.emptyDraft();
  formError = '';
  saving = false;
  notice = '';

  readonly formatDate = formatDate;
  readonly today = todayIso();
  readonly minDue = addDays(this.today, 1);
  readonly maxDue = addDays(this.today, 60);

  private borrowingsSub?: Subscription;
  private booksSub?: Subscription;
  private readersSub?: Subscription;

  constructor(
    public borrowingService: BorrowingService,
    private bookService: BookService,
    private readerService: ReaderService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.borrowingsSub = this.borrowingService.getBorrowings().subscribe((data) => {
      this.borrowings = data;
      this.filterBorrowings();
      this.cdr.markForCheck();
    });
    this.booksSub = this.bookService.getBooks().subscribe((data) => {
      this.books = data;
      this.cdr.markForCheck();
    });
    this.readersSub = this.readerService.getReaders().subscribe((data) => {
      this.readers = data;
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.borrowingsSub?.unsubscribe();
    this.booksSub?.unsubscribe();
    this.readersSub?.unsubscribe();
  }

  get sourceLabel(): string {
    const source: DataSource = this.borrowingService.source();
    if (source === 'api') return 'NodeJS API';
    if (source === 'firebase') return 'Firebase';
    return 'Bộ nhớ trình duyệt (demo)';
  }

  get activeReaders(): Reader[] {
    return this.readers.filter((reader) => reader.status === 'ACTIVE');
  }

  readonly code = borrowingCode;

  get hasActiveFilter(): boolean {
    return !!(this.keyword.trim() || this.selectedStatus);
  }

  get totalCount(): number {
    return this.borrowings.length;
  }

  get activeCount(): number {
    return this.borrowings.filter((item) => !item.returnedAt).length;
  }

  get overdueCount(): number {
    return this.borrowings.filter((item) => this.getStatus(item) === 'OVERDUE').length;
  }

  get returnedCount(): number {
    return this.borrowings.filter((item) => !!item.returnedAt).length;
  }

  getStatus(borrowing: Borrowing): BorrowingStatus {
    return this.borrowingService.getStatus(borrowing);
  }

  statusLabel(borrowing: Borrowing): string {
    const status = this.getStatus(borrowing);
    if (status === 'RETURNED') return 'Đã trả';
    if (status === 'OVERDUE') return 'Quá hạn';
    return 'Đang mượn';
  }

  canReturn(borrowing: Borrowing): boolean {
    return !borrowing.returnedAt;
  }

  canRenew(borrowing: Borrowing): boolean {
    return (
      !borrowing.returnedAt &&
      borrowing.dueAt >= this.today &&
      borrowing.renewCount < this.borrowingService.maxRenewals
    );
  }

  renewTitle(borrowing: Borrowing): string {
    if (borrowing.returnedAt) return 'Phiếu đã trả';
    if (borrowing.dueAt < this.today) return 'Phiếu quá hạn — không thể gia hạn';
    if (borrowing.renewCount >= this.borrowingService.maxRenewals) {
      return `Đã gia hạn tối đa ${this.borrowingService.maxRenewals} lần`;
    }
    return 'Gia hạn thêm 7 ngày';
  }

  filterBorrowings(): void {
    const search = this.keyword.trim().toLowerCase();

    this.filteredBorrowings = this.borrowings
      .filter((item) => {
        const matchKeyword =
          !search ||
          item.readerName.toLowerCase().includes(search) ||
          item.bookTitle.toLowerCase().includes(search) ||
          borrowingCode(item.borrowingId).toLowerCase().includes(search);

        const matchStatus = !this.selectedStatus || this.getStatus(item) === this.selectedStatus;
        return matchKeyword && matchStatus;
      })
      // Phiếu mới tạo luôn hiển thị đầu danh sách
      .sort((a, b) => b.borrowingId - a.borrowingId);

    this.currentPage = 1;
  }

  get paginatedBorrowings(): Borrowing[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredBorrowings.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.ceil(this.filteredBorrowings.length / this.pageSize);
  }

  get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, index) => index + 1);
  }

  get rangeStart(): number {
    return this.filteredBorrowings.length === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get rangeEnd(): number {
    return (this.currentPage - 1) * this.pageSize + this.paginatedBorrowings.length;
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  openCreate(): void {
    this.draft = this.emptyDraft();
    this.formError = '';
    this.creating = true;
  }

  closeCreate(): void {
    this.creating = false;
    this.formError = '';
  }

  async submitCreate(): Promise<void> {
    if (this.saving) return;

    this.formError = '';
    const readerId = Number(this.draft.readerId);
    const bookId = Number(this.draft.bookId);
    const dueAt = this.draft.dueAt;
    const note = this.draft.note.trim();

    if (!Number.isInteger(readerId) || readerId <= 0) {
      this.formError = 'Vui lòng chọn độc giả.';
      return;
    }
    if (!Number.isInteger(bookId) || bookId <= 0) {
      this.formError = 'Vui lòng chọn sách.';
      return;
    }
    if (!dueAt) {
      this.formError = 'Vui lòng chọn hạn trả.';
      return;
    }
    if (dueAt <= this.today) {
      this.formError = 'Hạn trả phải sau ngày mượn (hôm nay).';
      return;
    }
    if (dueAt > this.maxDue) {
      this.formError = `Hạn trả tối đa ${this.borrowingService.maxLoanDays} ngày kể từ hôm nay.`;
      return;
    }
    if (note.length > 200) {
      this.formError = 'Ghi chú tối đa 200 ký tự.';
      return;
    }

    this.saving = true;
    const result: ActionResult = await this.borrowingService.createBorrowing({ readerId, bookId, dueAt, note });
    this.saving = false;
    this.cdr.markForCheck();

    if (!result.ok) {
      this.formError = result.error ?? 'Không thể tạo phiếu mượn. Vui lòng thử lại.';
      return;
    }

    this.closeCreate();
  }

  async returnBook(borrowing: Borrowing): Promise<void> {
    this.notice = '';
    const result = await this.borrowingService.returnBook(borrowing.borrowingId);
    if (!result.ok) {
      this.notice = result.error ?? 'Không thể ghi nhận trả sách.';
    }
    this.cdr.markForCheck();
  }

  async renewBorrowing(borrowing: Borrowing): Promise<void> {
    this.notice = '';
    const result = await this.borrowingService.renewBorrowing(borrowing.borrowingId);
    if (!result.ok) {
      this.notice = result.error ?? 'Không thể gia hạn phiếu mượn.';
    }
    this.cdr.markForCheck();
  }

  async deleteBorrowing(borrowing: Borrowing): Promise<void> {
    this.notice = '';
    const message = borrowing.returnedAt
      ? `Xóa phiếu ${borrowingCode(borrowing.borrowingId)} của ${borrowing.readerName}?`
      : `Xóa phiếu ${borrowingCode(borrowing.borrowingId)}? Sách "${borrowing.bookTitle}" sẽ được trả lại kho.`;
    if (!window.confirm(message)) return;

    const result = await this.borrowingService.deleteBorrowing(borrowing.borrowingId);
    if (!result.ok) {
      this.notice = result.error ?? 'Không thể xóa phiếu mượn.';
    }
    this.cdr.markForCheck();
  }

  dismissNotice(): void {
    this.notice = '';
  }

  private emptyDraft(): BorrowDraft {
    return { readerId: 0, bookId: 0, dueAt: addDays(todayIso(), 14), note: '' };
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeCreate();
  }
}
