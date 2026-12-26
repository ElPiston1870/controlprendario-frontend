import { afterNextRender, Component, DestroyRef, effect, inject, Input, OnChanges, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { gsap } from 'gsap';
import { AppearanceService } from './appearance.service';

@Component({
  selector: 'app-animated-money', standalone: true,
  template: `<span [attr.aria-label]="format(value)"><span aria-hidden="true">{{ format(display()) }}</span></span>`
})
export class AnimatedMoneyComponent implements OnChanges {
  @Input() value = 0;
  readonly display = signal(0);
  private readonly appearance = inject(AppearanceService);
  private readonly translate = inject(TranslateService);
  private readonly destroy = inject(DestroyRef);
  private tween?: gsap.core.Tween;
  private rendered = false;
  private language = signal(this.translate.currentLang || 'es');

  constructor() {
    afterNextRender(() => { this.rendered = true; this.animate(); });
    this.translate.onLangChange.pipe(takeUntilDestroyed()).subscribe(event => this.language.set(event.lang));
    effect(() => { if (this.appearance.reduceMotion()) { this.tween?.kill(); this.display.set(this.value); } }, { allowSignalWrites: true });
    this.destroy.onDestroy(() => this.tween?.kill());
  }
  ngOnChanges(): void { if (this.rendered) this.animate(); else this.display.set(this.value); }
  format(value: number): string { return new Intl.NumberFormat(this.language(), { style: 'currency', currency: 'COP' }).format(value); }
  private animate(): void {
    this.tween?.kill();
    if (this.appearance.reduceMotion()) { this.display.set(this.value); return; }
    const state = { value: 0 };
    this.tween = gsap.to(state, { value: this.value, duration: 0.9, ease: 'power3.out',
      onUpdate: () => this.display.set(Math.round(state.value)), onComplete: () => this.display.set(this.value) });
  }
}
