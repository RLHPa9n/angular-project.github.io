import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { Book } from '../../models/book.model';
import { BookService, DataSource } from '../../services/book.service';
import { BorrowingService } from '../../../borrowings/services/borrowing.service';
import { ActionResult } from '../../../../shared/models/action-result.model';

interface BookDraft {
  title: string;
  author: string;
  category: string;
  isbn: string;
  publisher: string;
  publishYear: number;
  quantity: number;
  description: string;
}

interface BookErrors {
  title: string;
  author: string;
  isbn: string;
  publishYear: string;
  quantity: string;
}

@Component({
  selector: 'app-book-list',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './book-list.component.html',
  styleUrl: './book-list.component.css'
})
export class BookListComponent implements OnInit, OnDestroy {
  books: Book[] = [];
  filteredBooks: Book[] = [];

  keyword = '';
  selectedCategory = '';
  selectedStatus = '';

  currentPage = 1;
  pageSize = 5;

  selectedBook: Book | null = null;

  // Dialog thêm / sửa sách
  creating = false;
  editingId: number | null = null;
  draft: BookDraft = this.emptyDraft();
  errors: BookErrors = this.emptyErrors();
  formError = '';
  saving = false;

  // Thông báo lỗi nghiệp vụ (vd: xóa sách đang được mượn)
  notice = '';

  private subscription?: Subscription;
  private querySubscription?: Subscription;

  constructor(
    public bookService: BookService,
    private borrowingService: BorrowingService,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.subscription = this.bookService.getBooks().subscribe((data) => {
      this.books = data;
      this.filterBooks();
      this.cdr.markForCheck();
    });

    // Từ khóa truyền từ ô tìm kiếm trên thanh tiêu đề (?q=...)
    this.querySubscription = this.route.queryParamMap.subscribe((params) => {
      this.keyword = params.get('q') ?? '';
      this.filterBooks();
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.querySubscription?.unsubscribe();
  }

  get sourceLabel(): string {
    const source: DataSource = this.bookService.source();
    if (source === 'firebase') return 'Firebase Firestore';
    if (source === 'api') return 'NodeJS API';
    return 'Bộ nhớ trình duyệt (demo)';
  }

  // Danh sách thể loại
  get categories(): string[] {
    return [...new Set(this.books.map((book) => book.category).filter(Boolean))];
  }

  get hasActiveFilter(): boolean {
    return !!(this.keyword.trim() || this.selectedCategory || this.selectedStatus);
  }

  get dialogTitle(): string {
    return this.editingId === null ? 'Thêm sách mới' : 'Sửa thông tin sách';
  }

  get dialogSubtitle(): string {
    return this.editingId === null
      ? 'Điền thông tin cơ bản để đưa sách vào kho.'
      : 'Cập nhật thông tin đầu sách. Số lượng đang cho mượn được giữ nguyên.';
  }

  // Tìm kiếm kết hợp nhiều tiêu chí: từ khóa + thể loại + trạng thái
  filterBooks(): void {
    const search = this.keyword.trim().toLowerCase();

    this.filteredBooks = this.books.filter((book) => {
      const matchKeyword =
        !search ||
        book.title.toLowerCase().includes(search) ||
        book.author.toLowerCase().includes(search) ||
        book.isbn.toLowerCase().includes(search) ||
        book.publisher.toLowerCase().includes(search);

      const matchCategory = !this.selectedCategory || book.category === this.selectedCategory;

      const matchStatus =
        !this.selectedStatus ||
        (this.selectedStatus === 'AVAILABLE' && book.available > 0) ||
        (this.selectedStatus === 'OUT_OF_STOCK' && book.available === 0);

      return matchKeyword && matchCategory && matchStatus;
    });

    this.currentPage = 1;
  }

  clearFilters(): void {
    this.keyword = '';
    this.selectedCategory = '';
    this.selectedStatus = '';
    this.filterBooks();
  }

  // Danh sách sách trên trang hiện tại
  get paginatedBooks(): Book[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredBooks.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.ceil(this.filteredBooks.length / this.pageSize);
  }

  get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, index) => index + 1);
  }

  get rangeStart(): number {
    return this.filteredBooks.length === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get rangeEnd(): number {
    return (this.currentPage - 1) * this.pageSize + this.paginatedBooks.length;
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  // Thống kê
  get totalQuantity(): number {
    return this.books.reduce((total, book) => total + book.quantity, 0);
  }

  get availableQuantity(): number {
    return this.books.reduce((total, book) => total + book.available, 0);
  }

  get outOfStockCount(): number {
    return this.books.filter((book) => book.available === 0).length;
  }

  // Xem chi tiết
  viewBook(book: Book): void {
    this.selectedBook = book;
  }

  closeDetail(): void {
    this.selectedBook = null;
  }

  // Mở dialog thêm sách
  openCreate(): void {
    this.editingId = null;
    this.draft = this.emptyDraft();
    this.errors = this.emptyErrors();
    this.formError = '';
    this.creating = true;
  }

  // Mở dialog sửa sách
  openEdit(book: Book): void {
    this.editingId = book.bookId;
    this.draft = {
      title: book.title,
      author: book.author,
      category: book.category,
      isbn: book.isbn === 'Đang cập nhật' ? '' : book.isbn,
      publisher: book.publisher === 'Đang cập nhật' ? '' : book.publisher,
      publishYear: book.publishYear,
      quantity: book.quantity,
      description: book.description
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

  async submitCreate(): Promise<void> {
    if (this.saving) return;

    const values = {
      title: this.draft.title.trim(),
      author: this.draft.author.trim(),
      category: this.draft.category.trim() || 'Chưa phân loại',
      isbn: this.draft.isbn.trim(),
      publisher: this.draft.publisher.trim() || 'Đang cập nhật',
      publishYear: Number(this.draft.publishYear),
      quantity: Number(this.draft.quantity),
      description: this.draft.description.trim()
    };

    // Ràng buộc dữ liệu đầu vào
    const errors = this.emptyErrors();
    this.formError = '';

    if (!values.title) {
      errors.title = 'Vui lòng nhập tên sách.';
    } else if (values.title.length < 2) {
      errors.title = 'Tên sách cần ít nhất 2 ký tự.';
    }

    if (!values.author) {
      errors.author = 'Vui lòng nhập tác giả.';
    }

    if (values.isbn && !/^[0-9-]{3,17}$/.test(values.isbn)) {
      errors.isbn = 'ISBN chỉ gồm chữ số và dấu gạch, dài 3–17 ký tự.';
    }

    if (!Number.isInteger(values.publishYear) || values.publishYear < 1900 || values.publishYear > 2100) {
      errors.publishYear = 'Năm xuất bản phải trong khoảng 1900–2100.';
    }

    if (!Number.isInteger(values.quantity) || values.quantity < 1 || values.quantity > 9999) {
      errors.quantity = 'Số lượng là số nguyên từ 1 đến 9999.';
    }

    let onLoan = 0;
    if (this.editingId !== null) {
      const existing = this.bookService.getBookById(this.editingId);
      onLoan = existing ? Math.max(0, existing.quantity - existing.available) : 0;
      if (!errors.quantity && values.quantity < onLoan) {
        errors.quantity = `Số lượng không thể nhỏ hơn ${onLoan} bản đang được mượn.`;
      }
    }

    this.errors = errors;
    if (errors.title || errors.author || errors.isbn || errors.publishYear || errors.quantity) {
      return;
    }

    const bookData = {
      title: values.title,
      author: values.author,
      category: values.category,
      isbn: values.isbn || 'Đang cập nhật',
      publisher: values.publisher,
      publishYear: values.publishYear,
      quantity: values.quantity,
      description: values.description
    };

    this.saving = true;
    let result: ActionResult;

    if (this.editingId !== null) {
      result = await this.bookService.updateBook({
        ...bookData,
        bookId: this.editingId,
        available: Math.max(0, values.quantity - onLoan)
      });
    } else {
      result = await this.bookService.addBook({ ...bookData, available: values.quantity });
    }
    this.saving = false;
    this.cdr.markForCheck();

    if (!result.ok) {
      this.formError = result.error ?? 'Không thể lưu thông tin sách. Vui lòng thử lại.';
      return;
    }

    this.closeCreate();
  }

  // Xóa sách (chặn nếu sách đang được mượn)
  async deleteBook(book: Book): Promise<void> {
    this.notice = '';
    await this.borrowingService.whenReady();

    const activeLoans = this.borrowingService.countActiveByBook(book.bookId);
    if (activeLoans > 0) {
      this.notice = `Không thể xóa "${book.title}": còn ${activeLoans} phiếu mượn chưa trả. Hãy xử lý trả sách trước.`;
      this.cdr.markForCheck();
      return;
    }

    const confirmed = window.confirm(`Xóa sách "${book.title}" khỏi kho? Hành động này không thể hoàn tác.`);
    if (!confirmed) return;

    const result = await this.bookService.deleteBook(book.bookId);
    if (!result.ok) {
      this.notice = result.error ?? 'Không thể xóa sách. Vui lòng thử lại.';
    }
    this.cdr.markForCheck();
  }

  dismissNotice(): void {
    this.notice = '';
  }

  getBookStatus(book: Book): string {
    return book.available > 0 ? 'Còn sách' : 'Hết sách';
  }

  private emptyDraft(): BookDraft {
    return {
      title: '',
      author: '',
      category: '',
      isbn: '',
      publisher: '',
      publishYear: new Date().getFullYear(),
      quantity: 1,
      description: ''
    };
  }

  private emptyErrors(): BookErrors {
    return { title: '', author: '', isbn: '', publishYear: '', quantity: '' };
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeDetail();
    this.closeCreate();
  }
}
