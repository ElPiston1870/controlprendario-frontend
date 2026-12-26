import { Component, OnInit, HostListener, OnDestroy, HostBinding } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { SidebarService } from '../../services/sidebar.service';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterModule, CommonModule, TranslateModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css'
})
export class SidebarComponent implements OnInit, OnDestroy {
  isSidebarCollapsed = false;
  private destroy$ = new Subject<void>();
  showSupportModal = false;
  isMobile = false;
  private lastMobile?: boolean;
  @HostBinding('class.is-collapsed') get collapsed(): boolean { return this.isSidebarCollapsed; }

  closeOnMobile(): void { if (this.isMobile) this.sidebarService.setSidebarState(true); }
  closeMenu(): void { this.sidebarService.setSidebarState(true); }
  @HostListener('document:keydown.escape') onEscape(): void { this.closeOnMobile(); }

  constructor(
    private sidebarService: SidebarService,
    private translateService: TranslateService
  ) {}

  toggleSupportModal() {
    this.showSupportModal = !this.showSupportModal;
  }

  ngOnInit(): void {
    this.sidebarService.isCollapsed$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        this.isSidebarCollapsed = state;
      });

    this.checkScreenSize();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  checkScreenSize(): void {
    if (typeof window !== 'undefined') {
      this.isMobile = window.innerWidth <= 900;
      if (this.lastMobile !== this.isMobile) {
        this.sidebarService.setSidebarState(this.isMobile);
        this.lastMobile = this.isMobile;
      }
    }
  }

  @HostListener('window:resize', ['$event'])
  onResize(): void {
    this.checkScreenSize();
  }
}
