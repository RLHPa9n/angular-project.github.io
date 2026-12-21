import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription, combineLatest } from 'rxjs';

import { Book } from '../books/models/book.model';
import { BookService } from '../books/services/book.service';
import { Reader } from '../readers/models/reader.model';
import { ReaderService } from '../readers/services/reader.service';
import { Borrowing, BorrowingStatus } from '../borrowings/models/borrowing.model';
import { BorrowingService } from '../borrowings/services/borrowing.service';
import { addDays, formatDate, todayIso, weekdayShort } from '../../shared/utils/date.util';

interface Stat {
  label: string;
  value: string;
  note: string;
  tone: 'neutral' | 'alert';
}

interface DayBar {
  day: string;
  full: string;
  iso: string;
  value: number;
  height: number;
}

interface RecentRow {
  id: number;
  reader: string;
  book: string;
  date: string;
  due: string;
  /** Trạng thái hiển thị bằng biểu tượng + màu (không dùng chữ) */
  status: BorrowingStatus;
  /** Nhãn trợ năng cho biểu tượng trạng thái */
  label: string;
}

const WEEKDAY_FULL: Record<string, string> = {
  CN: 'Chủ nhật',
  T2: 'Thứ Hai',
  T3: 'Thứ Ba',
  T4: 'Thứ Tư',
  T5: 'Thứ Năm',
  T6: 'Thứ Sáu',
  T7: 'Thứ Bảy'
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit, OnDestroy {
  readonly today = this.formatToday();

  stats: Stat[] = [];
  weekly: DayBar[] = [];
  peak = 1;
  recent: RecentRow[] = [];
  chartLabel = 'Biểu đồ lượt mượn sách 7 ngày gần nhất';

  private sub?: Subscription;

  constructor(
    private bookService: BookService,
    private readerService: ReaderService,
    private borrowingService: BorrowingService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.sub = combineLatest([
      this.bookService.getBooks(),
      this.readerService.getReaders(),
      this.borrowingService.getBorrowings()
    ]).subscribe(([books, readers, borrowings]) => {
      this.recompute(books, readers, borrowings);
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  private formatToday(): string {
    const formatted = new Intl.DateTimeFormat('vi-VN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date());
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }

  private recompute(books: Book[], readers: Reader[], borrowings: Borrowing[]): void {
    const active = borrowings.filter((item) => !item.returnedAt);
    const overdue = borrowings.filter((item) => this.borrowingService.getStatus(item) === 'OVERDUE');
    const activeReaders = readers.filter((reader) => reader.status === 'ACTIVE').length;
    const totalCopies = books.reduce((sum, book) => sum + book.quantity, 0);

    this.stats = [
      {
        label: 'Tổng số đầu sách',
        value: String(books.length),
        note: `${totalCopies} bản trong kho`,
        tone: 'neutral'
      },
      {
        label: 'Độc giả',
        value: String(readers.length),
        note: `${activeReaders} thẻ đang hoạt động`,
        tone: 'neutral'
      },
      {
        label: 'Đang được mượn',
        value: String(active.length),
        note: 'Đang lưu hành',
        tone: 'neutral'
      },
      {
        label: 'Quá hạn',
        value: String(overdue.length),
        note: overdue.length > 0 ? 'Cần xử lý' : 'Không có phiếu quá hạn',
        tone: overdue.length > 0 ? 'alert' : 'neutral'
      }
    ];

    // Biểu đồ: số phiếu mượn được tạo trong 7 ngày gần nhất (tính cả hôm nay)
    const today = todayIso();
    const counts = new Map<string, number>();
    for (const item of borrowings) {
      counts.set(item.borrowedAt, (counts.get(item.borrowedAt) ?? 0) + 1);
    }

    const days = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
    const values = days.map((iso) => counts.get(iso) ?? 0);
    this.peak = Math.max(1, ...values);

    this.weekly = days.map((iso, index) => {
      const short = weekdayShort(iso);
      return {
        day: short,
        full: WEEKDAY_FULL[short] ?? short,
        iso,
        value: values[index],
        height: Math.round((values[index] / this.peak) * 100)
      };
    });

    this.chartLabel =
      'Biểu đồ lượt mượn sách 7 ngày gần nhất: ' +
      this.weekly.map((item) => `${item.full} ${item.value}`).join(', ') +
      '.';

    // Giao dịch gần đây: 5 phiếu mới nhất
    const sorted = [...borrowings].sort((a, b) => {
      if (a.borrowedAt === b.borrowedAt) return b.borrowingId - a.borrowingId;
      return a.borrowedAt < b.borrowedAt ? 1 : -1;
    });

    this.recent = sorted.slice(0, 5).map((item) => {
      const status: BorrowingStatus = this.borrowingService.getStatus(item);
      return {
        id: item.borrowingId,
        reader: item.readerName,
        book: item.bookTitle,
        date: formatDate(item.borrowedAt),
        due: formatDate(item.dueAt),
        status,
        label: status === 'RETURNED' ? 'Đã trả' : status === 'OVERDUE' ? 'Quá hạn' : 'Đang mượn'
      };
    });
  }
}
