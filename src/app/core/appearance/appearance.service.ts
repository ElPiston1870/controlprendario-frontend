import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { computed, DestroyRef, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';

@Injectable({ providedIn: 'root' })
export class AppearanceService {
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroy = inject(DestroyRef);
  private readonly preference = signal<ThemePreference>('system');
  private readonly systemDark = signal(false);
  private readonly systemReduced = signal(false);
  private readonly motion = signal(true);
  readonly theme = this.preference.asReadonly();
  readonly motionEnabled = this.motion.asReadonly();
  readonly isDark = computed(() => this.preference() === 'dark' || this.preference() === 'system' && this.systemDark());
  readonly reduceMotion = computed(() => !this.motion() || this.systemReduced());

  constructor() {
    if (!this.browser) return;
    const view = this.document.defaultView!;
    const dark = view.matchMedia('(prefers-color-scheme: dark)');
    const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
    this.systemDark.set(dark.matches);
    this.systemReduced.set(reduced.matches);
    const saved = this.read('cp.theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') this.preference.set(saved);
    this.motion.set(this.read('cp.motion') !== 'off');
    this.apply();
    const onDark = (event: MediaQueryListEvent) => { this.systemDark.set(event.matches); this.apply(); };
    const onReduced = (event: MediaQueryListEvent) => this.systemReduced.set(event.matches);
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'cp.theme') {
        const value = event.newValue;
        this.preference.set(value === 'light' || value === 'dark' ? value : 'system');
        this.apply();
      }
      if (event.key === 'cp.motion') this.motion.set(event.newValue !== 'off');
    };
    dark.addEventListener('change', onDark);
    reduced.addEventListener('change', onReduced);
    view.addEventListener('storage', onStorage);
    this.destroy.onDestroy(() => {
      dark.removeEventListener('change', onDark);
      reduced.removeEventListener('change', onReduced);
      view.removeEventListener('storage', onStorage);
    });
  }

  setTheme(theme: ThemePreference): void {
    this.preference.set(theme);
    this.save('cp.theme', theme);
    this.apply();
  }

  toggleTheme(): void { this.setTheme(this.isDark() ? 'light' : 'dark'); }
  setMotion(enabled: boolean): void { this.motion.set(enabled); this.save('cp.motion', enabled ? 'on' : 'off'); }

  private apply(): void {
    if (!this.browser) return;
    const theme = this.isDark() ? 'dark' : 'light';
    this.document.documentElement.setAttribute('data-theme', theme);
    this.document.documentElement.setAttribute('data-bs-theme', theme);
    this.document.documentElement.style.colorScheme = theme;
  }
  private read(key: string): string | null {
    try { return this.document.defaultView?.localStorage.getItem(key) ?? null; } catch { return null; }
  }
  private save(key: string, value: string): void {
    if (!this.browser) return;
    try { this.document.defaultView?.localStorage.setItem(key, value); } catch { /* El tema funciona también sin almacenamiento. */ }
  }
}
