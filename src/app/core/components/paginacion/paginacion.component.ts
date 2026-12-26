import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-paginacion',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  template: `
    <div class="d-flex flex-wrap gap-3 align-items-center justify-content-between py-3">
      <div class="text-muted" role="status" aria-live="polite">
        {{ 'SEARCH.RANGE' | translate: { first: totalItems ? (currentPage - 1) * pageSize + 1 : 0,
          last: Math.min(currentPage * pageSize, totalItems), total: totalItems } }}
      </div>
      <label class="d-flex align-items-center gap-2 text-muted">
        {{ 'SEARCH.PAGE_SIZE' | translate }}
        <select class="form-select form-select-sm w-auto" [value]="pageSize"
          (change)="sizeChange.emit(+$any($event.target).value)">
          <option *ngFor="let size of [5, 10, 25, 50]" [value]="size">{{ size }}</option>
        </select>
      </label>
      <nav [attr.aria-label]="'SEARCH.PAGINATION' | translate">
        <ul class="pagination pagination-sm mb-0">
          <li class="page-item" [class.disabled]="loading || currentPage <= 1">
            <button class="page-link" type="button" [disabled]="loading || currentPage <= 1"
              (click)="pageChange.emit(currentPage - 1)">{{ 'SEARCH.PREVIOUS' | translate }}</button>
          </li>
          <li class="page-item" *ngFor="let page of pages; let i = index; trackBy: trackIndex"
            [class.active]="page === currentPage" [class.disabled]="page === -1">
            <span *ngIf="page === -1" class="page-link">…</span>
            <button *ngIf="page !== -1" type="button" class="page-link" [disabled]="loading"
              [attr.aria-current]="page === currentPage ? 'page' : null"
              [attr.aria-label]="('SEARCH.PAGE' | translate) + ' ' + page"
              (click)="pageChange.emit(page)">{{ page }}</button>
          </li>
          <li class="page-item" [class.disabled]="loading || currentPage >= totalPages">
            <button class="page-link" type="button" [disabled]="loading || currentPage >= totalPages"
              (click)="pageChange.emit(currentPage + 1)">{{ 'SEARCH.NEXT' | translate }}</button>
          </li>
        </ul>
      </nav>
    </div>
  `
})
export class PaginacionComponent {
  @Input() currentPage = 1;
  @Input() pageSize = 5;
  @Input() totalItems = 0;
  @Input() totalPages = 0;
  @Input() pages: number[] = [];
  @Input() loading = false;
  @Output() pageChange = new EventEmitter<number>();
  @Output() sizeChange = new EventEmitter<number>();
  protected Math = Math;
  trackIndex(index: number): number { return index; }
}
