import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { Reader, ReaderDraft } from '../../models/reader.model';
import { ReaderService } from '../../services/reader.service';
import { BorrowingService } from '../../../borrowings/services/borrowing.service';
import { Borrowing } from '../../../borrowings/models/borrowing.model';
import { DataSource } from '../../../books/services/book.service';
import { ActionResult } from '../../../../shared/models/action-result.model';
import { formatDate } from '../../../../shared/utils/date.util';

interface ReaderErrors {
  name: string;
  email: string;
  phone: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^0\d{9,10}$/;

@Component({
  selector: 'app-reader-list',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './reader-list.component.html'
})
export class ReaderListComponent implements OnInit, OnDestroy {
  readers: Reader[] = [];
  filteredReaders: Reader[] = [];
  borrowings: Borrowing[] = [];

  keyword = '';
  selectedStatus = '';

  currentPage = 1;
  pageSize = 6;

  selectedReader: Reader | null = null;

  creating = false;
  editingId: number | null = null;
  draft: ReaderDraft = this.emptyDraft();
  errors: ReaderErrors = this.emptyErrors();
  formError = '';
  saving = false;
  notice = '';

  readonly formatDate = formatDate;

  private readersSub?: Subscription;
  private borrowingsSub?: Subscription;

  constructor(
    public readerService: ReaderService,
    private borrowingService: BorrowingService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.readersSub = this.readerService.getReaders().subscribe((data) => {
      this.readers = data;
      this.filterReaders();
      this.cdr.markForCheck();
    });
    this.borrowingsSub = this.borrowingService.getBorrowings().subscribe((data) => {
      this.borrowings = data;
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.readersSub?.unsubscribe();
    this.borrowingsSub?.unsubscribe();
    this.readersSub = undefined;
    this.borrowingsSub = undefined;
  }

  get sourceLabel(): string {
    const source: DataSource = this.readerService.source();
    if (source === 'api') return 'NodeJS API';
    if (source === 'firebase') return 'Firebase';
    return 'Bộ nhớ trình duyệt (demo)';
  }

  get activeCount(): number {
    return this.readers.filter((reader) => reader.status === 'ACTIVE').length;
  }

  get lockedCount(): number {
    return this.readers.filter((reader) => reader.status === 'LOCKED').length;
  }

  get openLoanCount(): number {
    return this.borrowings.filter((item) => !item.returnedAt).length;
  }

  get hasActiveFilter(): boolean {
    return !!(this.keyword.trim() || this.selectedStatus);
  }

  get dialogTitle(): string {
    return this.editingId === null ? 'Thêm độc giả' : 'Sửa thẻ độc giả';
  }

  get dialogSubtitle(): string {
    return this.editingId === null
      ? 'Mã thẻ và ngày tham gia được cấp tự động khi lưu.'
      : 'Cập nhật thông tin liên hệ và trạng thái thẻ thư viện.';
  }

  activeLoansOf(readerId: number): number {
    return this.borrowings.filter((item) => item.readerId === readerId && !item.returnedAt).length;
  }

  filterReaders(): void {
    const search = this.keyword.trim().toLowerCase();

    this.filteredReaders = this.readers.filter((reader) => {
      const matchKeyword =
        !search ||
        reader.name.toLowerCase().includes(search) ||
        reader.email.toLowerCase().includes(search) ||
        reader.phone.toLowerCase().includes(search) ||
        reader.cardNumber.toLowerCase().includes(search);

      const matchStatus = !this.selectedStatus || reader.status === this.selectedStatus;
      return matchKeyword && matchStatus;
    });

    this.currentPage = 1;
  }

  get paginatedReaders(): Reader[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredReaders.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.ceil(this.filteredReaders.length / this.pageSize);
  }

  get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, index) => index + 1);
  }

  get rangeStart(): number {
    return this.filteredReaders.length === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get rangeEnd(): number {
    return (this.currentPage - 1) * this.pageSize + this.paginatedReaders.length;
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  viewReader(reader: Reader): void {
    this.selectedReader = reader;
  }

  closeDetail(): void {
    this.selectedReader = null;
  }

  openCreate(): void {
    this.editingId = null;
    this.draft = this.emptyDraft();
    this.errors = this.emptyErrors();
    this.formError = '';
    this.creating = true;
  }

  openEdit(reader: Reader): void {
    this.editingId = reader.readerId;
    this.draft = {
      name: reader.name,
      email: reader.email,
      phone: reader.phone,
      status: reader.status,
      note: reader.note
    };
    this.errors = this.emptyErrors();
    this.formError = '';
    this.creating = true;
  }

  closeCreate(): void {
    this.creating = false;
    this.editingId = null;
    this.errors = this.emptyErrors();
    this.formError = '';
  }

  async submitReader(): Promise<void> {
    if (this.saving) return;

    const values = {
      name: this.draft.name.trim(),
      email: this.draft.email.trim().toLowerCase(),
      phone: this.draft.phone.trim(),
      status: this.draft.status,
      note: this.draft.note.trim()
    };

    const errors = this.emptyErrors();
    this.formError = '';

    if (!values.name) errors.name = 'Vui lòng nhập họ và tên độc giả.';
    else if (values.name.length < 2) errors.name = 'Họ và tên cần ít nhất 2 ký tự.';
    else if (values.name.length > 80) errors.name = 'Họ và tên tối đa 80 ký tự.';

    if (!values.email) errors.email = 'Vui lòng nhập email.';
    else if (!EMAIL_RE.test(values.email)) errors.email = 'Email không đúng định dạng.';

    if (values.phone && !PHONE_RE.test(values.phone)) {
      errors.phone = 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.';
    }

    if (values.note.length > 200) {
      this.formError = 'Ghi chú tối đa 200 ký tự.';
    }

    this.errors = errors;
    if (errors.name || errors.email || errors.phone || this.formError) return;

    this.saving = true;
    let result: ActionResult;

    if (this.editingId !== null) {
      const existing = this.readerService.getReaderById(this.editingId);
      if (!existing) {
        this.saving = false;
        this.formError = 'Không tìm thấy độc giả cần cập nhật.';
        return;
      }
      result = await this.readerService.updateReader({ ...existing, ...values });
    } else {
      result = await this.readerService.addReader(values);
    }
    this.saving = false;
    this.cdr.markForCheck();

    if (!result.ok) {
      this.formError = result.error ?? 'Không thể lưu thông tin độc giả. Vui lòng thử lại.';
      return;
    }

    this.closeCreate();
  }

  async deleteReader(reader: Reader): Promise<void> {
    this.notice = '';
    const activeLoans = this.activeLoansOf(reader.readerId);
    if (activeLoans > 0) {
      this.notice = `Không thể xóa "${reader.name}": độc giả còn ${activeLoans} phiếu mượn chưa trả.`;
      return;
    }

    const confirmed = window.confirm(`Xóa thẻ độc giả "${reader.name}" (${reader.cardNumber})?`);
    if (!confirmed) return;

    const result = await this.readerService.deleteReader(reader.readerId);
    if (!result.ok) {
      this.notice = result.error ?? 'Không thể xóa độc giả. Vui lòng thử lại.';
    }
    this.cdr.markForCheck();
  }

  dismissNotice(): void {
    this.notice = '';
  }

  getStatusLabel(reader: Reader): string {
    return reader.status === 'ACTIVE' ? 'Thẻ đang hoạt động' : 'Thẻ tạm khóa';
  }

  private emptyDraft(): ReaderDraft {
    return { name: '', email: '', phone: '', status: 'ACTIVE', note: '' };
  }

  private emptyErrors(): ReaderErrors {
    return { name: '', email: '', phone: '' };
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeDetail();
    this.closeCreate();
  }
}
