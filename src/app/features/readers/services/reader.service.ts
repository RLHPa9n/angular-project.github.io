import { Injectable, signal } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Reader, ReaderInput } from '../models/reader.model';
import { ActionResult } from '../../../shared/models/action-result.model';
import { ApiError, ApiService } from '../../../core/services/api.service';
import { addDays, todayIso } from '../../../shared/utils/date.util';
import type { DataSource } from '../../books/services/book.service';

@Injectable({
  providedIn: 'root'
})
export class ReaderService {
  private readonly storageKey = 'bookspace_readers_v1';

  private readers: Reader[] = this.loadReaders();
  private readonly readersSubject = new BehaviorSubject<Reader[]>([...this.readers]);

  readers$: Observable<Reader[]> = this.readersSubject.asObservable();

  readonly source = signal<DataSource>('local');

  private readonly initPromise: Promise<void>;
  private apiReady = false;

  constructor(private api: ApiService) {
    this.initPromise = this.init();
  }

  whenReady(): Promise<void> {
    return this.initPromise;
  }

  private async init(): Promise<void> {
    if (await this.api.probe()) {
      try {
        const remote = await this.api.get<Reader[]>('/readers');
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
      this.applyRemote(await this.api.get<Reader[]>('/readers'));
    } catch {
      // Giữ nguyên dữ liệu hiện có
    }
  }

  private applyRemote(remote: Reader[]): void {
    this.readers = remote
      .map((item) => this.normalize(item))
      .filter((item): item is Reader => item !== null)
      .sort((a, b) => a.readerId - b.readerId);
    this.persist(this.readers);
    this.readersSubject.next([...this.readers]);
  }

  private normalize(raw: Partial<Reader>): Reader | null {
    if (!raw || typeof raw.name !== 'string') return null;
    const readerId = Number(raw.readerId) || 0;
    return {
      readerId,
      cardNumber: String(raw.cardNumber ?? '').trim() || this.makeCard(readerId),
      name: raw.name.trim(),
      email: String(raw.email ?? '').trim(),
      phone: String(raw.phone ?? '').trim(),
      joinedAt: String(raw.joinedAt ?? todayIso()).slice(0, 10),
      status: raw.status === 'LOCKED' ? 'LOCKED' : 'ACTIVE',
      note: String(raw.note ?? '').trim()
    };
  }

  private loadReaders(): Reader[] {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
      return this.seedReaders();
    }

    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Reader[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Bỏ qua dữ liệu hỏng
    }

    const seed = this.seedReaders();
    this.persist(seed);
    return seed;
  }

  private persist(readers: Reader[]): void {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(readers));
    } catch {
      // Trình duyệt chặn localStorage — vẫn chạy trong bộ nhớ
    }
  }

  private seedReaders(): Reader[] {
    const today = todayIso();
    return [
      {
        readerId: 1,
        cardNumber: 'DG-0001',
        name: 'Nguyễn Minh Anh',
        email: 'minhanh.nguyen@email.com',
        phone: '0901234567',
        joinedAt: addDays(today, -400),
        status: 'ACTIVE',
        note: 'Thành viên thân thiết, thường mượn sách kỹ năng sống.'
      },
      {
        readerId: 2,
        cardNumber: 'DG-0002',
        name: 'Trần Gia Huy',
        email: 'giahuy.tran@email.com',
        phone: '0912345678',
        joinedAt: addDays(today, -320),
        status: 'ACTIVE',
        note: ''
      },
      {
        readerId: 3,
        cardNumber: 'DG-0003',
        name: 'Lê Khánh Linh',
        email: 'khanhlinh.le@email.com',
        phone: '0938123456',
        joinedAt: addDays(today, -250),
        status: 'ACTIVE',
        note: ''
      },
      {
        readerId: 4,
        cardNumber: 'DG-0004',
        name: 'Phạm Quốc Bảo',
        email: 'quocbao.pham@email.com',
        phone: '0945678901',
        joinedAt: addDays(today, -180),
        status: 'LOCKED',
        note: 'Tạm khóa do có sách quá hạn chưa trả.'
      },
      {
        readerId: 5,
        cardNumber: 'DG-0005',
        name: 'Hoàng Thu Trang',
        email: 'thutrang.hoang@email.com',
        phone: '0967345123',
        joinedAt: addDays(today, -150),
        status: 'LOCKED',
        note: 'Tạm khóa do có sách quá hạn chưa trả.'
      },
      {
        readerId: 6,
        cardNumber: 'DG-0006',
        name: 'Đỗ Anh Tuấn',
        email: 'anhtuan.do@email.com',
        phone: '0978123456',
        joinedAt: addDays(today, -120),
        status: 'ACTIVE',
        note: ''
      },
      {
        readerId: 7,
        cardNumber: 'DG-0007',
        name: 'Vũ Ngọc Mai',
        email: 'ngocmai.vu@email.com',
        phone: '0987654321',
        joinedAt: addDays(today, -90),
        status: 'ACTIVE',
        note: ''
      },
      {
        readerId: 8,
        cardNumber: 'DG-0008',
        name: 'Bùi Thanh Tùng',
        email: 'thanhtung.bui@email.com',
        phone: '0909876543',
        joinedAt: addDays(today, -45),
        status: 'ACTIVE',
        note: ''
      }
    ];
  }

  getReaders(): Observable<Reader[]> {
    return this.readers$;
  }

  getReaderById(readerId: number): Reader | undefined {
    return this.readers.find((reader) => reader.readerId === readerId);
  }

  async addReader(input: ReaderInput): Promise<ActionResult> {
    await this.initPromise;

    const duplicate = this.findByEmail(input.email);
    if (duplicate) {
      return { ok: false, error: 'Email này đã được dùng cho độc giả khác.' };
    }

    if (this.apiReady) {
      try {
        await this.api.post<Reader>('/readers', input);
        await this.reloadFromApi();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể thêm độc giả lên máy chủ.') };
      }
    }

    const readerId = this.getNextId();
    const reader: Reader = {
      readerId,
      cardNumber: this.makeCard(readerId),
      joinedAt: todayIso(),
      ...input,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      note: input.note.trim()
    };

    this.readers = [...this.readers, reader];
    this.updateReaders();
    return { ok: true };
  }

  async updateReader(reader: Reader): Promise<ActionResult> {
    await this.initPromise;

    const duplicate = this.findByEmail(reader.email, reader.readerId);
    if (duplicate) {
      return { ok: false, error: 'Email này đã được dùng cho độc giả khác.' };
    }

    if (this.apiReady) {
      try {
        await this.api.put<Reader>(`/readers/${reader.readerId}`, {
          name: reader.name,
          email: reader.email,
          phone: reader.phone,
          status: reader.status,
          note: reader.note
        });
        await this.reloadFromApi();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể cập nhật độc giả trên máy chủ.') };
      }
    }

    this.readers = this.readers.map((item) => (item.readerId === reader.readerId ? reader : item));
    this.updateReaders();
    return { ok: true };
  }

  async deleteReader(readerId: number): Promise<ActionResult> {
    await this.initPromise;

    if (this.apiReady) {
      try {
        await this.api.delete<unknown>(`/readers/${readerId}`);
        await this.reloadFromApi();
        return { ok: true };
      } catch (error) {
        return { ok: false, error: this.errorMessage(error, 'Không thể xóa độc giả trên máy chủ.') };
      }
    }

    this.readers = this.readers.filter((reader) => reader.readerId !== readerId);
    this.updateReaders();
    return { ok: true };
  }

  private findByEmail(email: string, excludeId?: number): Reader | undefined {
    const target = email.trim().toLowerCase();
    return this.readers.find(
      (reader) => reader.readerId !== excludeId && reader.email.toLowerCase() === target
    );
  }

  private updateReaders(): void {
    const snapshot = [...this.readers];
    this.persist(snapshot);
    this.readersSubject.next(snapshot);
  }

  private getNextId(): number {
    return this.readers.length > 0 ? Math.max(...this.readers.map((r) => r.readerId)) + 1 : 1;
  }

  private makeCard(readerId: number): string {
    return `DG-${String(readerId).padStart(4, '0')}`;
  }

  private errorMessage(error: unknown, fallback: string): string {
    return error instanceof ApiError && error.message ? error.message : fallback;
  }
}
