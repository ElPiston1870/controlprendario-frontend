import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppearanceService } from './appearance.service';

describe('Preferencias de apariencia', () => {
  let originalTheme: string | null;
  let originalMotion: string | null;
  let listeners: Record<string, ((event: MediaQueryListEvent) => void)[]>;

  beforeEach(() => {
    originalTheme = localStorage.getItem('cp.theme');
    originalMotion = localStorage.getItem('cp.motion');
    localStorage.removeItem('cp.theme');
    localStorage.removeItem('cp.motion');
    listeners = {};
    spyOn(window, 'matchMedia').and.callFake(query => {
      listeners[query] = [];
      return { matches: query.includes('color-scheme'), media: query,
        addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => listeners[query].push(listener),
        removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => {
          listeners[query] = listeners[query].filter(item => item !== listener);
        }
      } as unknown as MediaQueryList;
    });
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    for (const [key, value] of [['cp.theme', originalTheme], ['cp.motion', originalMotion]]) {
      if (value === null) localStorage.removeItem(key!); else localStorage.setItem(key!, value!);
    }
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-bs-theme');
    document.documentElement.style.removeProperty('color-scheme');
  });

  it('usa el tema del sistema inicialmente y reacciona a sus cambios', () => {
    const service = TestBed.inject(AppearanceService);
    expect(service.theme()).toBe('system');
    expect(service.isDark()).toBeTrue();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    listeners['(prefers-color-scheme: dark)'][0]({ matches: false } as MediaQueryListEvent);
    expect(service.isDark()).toBeFalse();
    expect(document.documentElement.dataset['bsTheme']).toBe('light');
  });

  it('restaura, alterna y persiste una preferencia explícita', () => {
    localStorage.setItem('cp.theme', 'light');
    const service = TestBed.inject(AppearanceService);
    expect(service.isDark()).toBeFalse();
    service.toggleTheme();
    expect(service.theme()).toBe('dark');
    expect(localStorage.getItem('cp.theme')).toBe('dark');
    service.toggleTheme();
    expect(service.theme()).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  it('respeta la reducción de movimiento del dispositivo incluso con animaciones activadas', () => {
    const service = TestBed.inject(AppearanceService);
    expect(service.reduceMotion()).toBeFalse();
    listeners['(prefers-reduced-motion: reduce)'][0]({ matches: true } as MediaQueryListEvent);
    service.setMotion(true);
    expect(service.reduceMotion()).toBeTrue();
    listeners['(prefers-reduced-motion: reduce)'][0]({ matches: false } as MediaQueryListEvent);
    service.setMotion(false);
    expect(service.reduceMotion()).toBeTrue();
    expect(localStorage.getItem('cp.motion')).toBe('off');
  });

  it('sincroniza las preferencias entre pestañas', () => {
    const service = TestBed.inject(AppearanceService);
    window.dispatchEvent(new StorageEvent('storage', { key: 'cp.theme', newValue: 'light' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'cp.motion', newValue: 'off' }));
    expect(service.theme()).toBe('light');
    expect(service.motionEnabled()).toBeFalse();
  });

  it('libera los observadores del sistema al destruirse', () => {
    TestBed.inject(AppearanceService);
    TestBed.resetTestingModule();
    expect(listeners['(prefers-color-scheme: dark)']).toEqual([]);
    expect(listeners['(prefers-reduced-motion: reduce)']).toEqual([]);
  });

  it('no consulta APIs del navegador al renderizar en el servidor', () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    const service = TestBed.inject(AppearanceService);
    service.setTheme('dark');
    expect(window.matchMedia).not.toHaveBeenCalled();
    expect(document.documentElement.hasAttribute('data-theme')).toBeFalse();
    expect(() => TestBed.resetTestingModule()).not.toThrow();
  });
});
