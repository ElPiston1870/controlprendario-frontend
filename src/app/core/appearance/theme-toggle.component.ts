import { Component, inject } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { AppearanceService } from './appearance.service';

@Component({
  selector: 'app-theme-toggle',
  standalone: true,
  imports: [TranslateModule],
  template: `
    <button type="button" class="theme-toggle" (click)="appearance.toggleTheme()"
      [attr.aria-label]="(appearance.isDark() ? 'APPEARANCE.SWITCH_LIGHT' : 'APPEARANCE.SWITCH_DARK') | translate"
      [title]="(appearance.isDark() ? 'APPEARANCE.SWITCH_LIGHT' : 'APPEARANCE.SWITCH_DARK') | translate"
      [attr.aria-pressed]="appearance.isDark()">
      <i class="bi" [class.bi-sun]="!appearance.isDark()" [class.bi-moon-stars]="appearance.isDark()" aria-hidden="true"></i>
    </button>
  `
})
export class ThemeToggleComponent { readonly appearance = inject(AppearanceService); }
