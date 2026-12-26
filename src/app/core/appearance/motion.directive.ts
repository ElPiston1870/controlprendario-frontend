import { afterNextRender, DestroyRef, Directive, effect, ElementRef, inject, NgZone } from '@angular/core';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AppearanceService } from './appearance.service';

/** Las animaciones se limitan a presentación y se liberan al finalizar o abandonar la vista. */
@Directive({ selector: '[appMotion]', standalone: true })
export class MotionDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly appearance = inject(AppearanceService);
  private readonly zone = inject(NgZone);
  private readonly destroy = inject(DestroyRef);
  private readonly contexts = new Map<gsap.Context, Element[]>();
  private observer?: MutationObserver;
  private started = false;
  private frame = 0;
  private seen = new WeakSet<Element>();
  private readonly hovered = new Set<HTMLElement>();
  private readonly selector = '.page-heading, .titulo > .list-heading, .crear-cuerpo, .card, .taba, tbody tr, .search-results, .dropdown-menu.show, .modal.show .modal-dialog, [data-motion]';

  constructor() {
    effect(() => { if (this.appearance.reduceMotion()) this.stop(); });
    afterNextRender(() => this.zone.runOutsideAngular(() => this.start()));
    this.destroy.onDestroy(() => {
      if (!this.started) return;
      this.observer?.disconnect();
      if (this.frame) cancelAnimationFrame(this.frame);
      this.host.removeEventListener('pointerover', this.hover);
      this.host.removeEventListener('pointerout', this.leave);
      this.stop();
    });
  }

  private start(): void {
    this.started = true;
    gsap.registerPlugin(ScrollTrigger);
    this.observer = new MutationObserver(() => {
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => { this.frame = 0; this.reveal(); });
    });
    this.observer.observe(this.host, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    this.host.addEventListener('pointerover', this.hover);
    this.host.addEventListener('pointerout', this.leave);
    this.reveal();
  }

  private stop(): void {
    for (const context of this.contexts.keys()) context.revert();
    this.contexts.clear();
    for (const target of this.hovered) {
      gsap.killTweensOf(target);
      gsap.set(target, { clearProps: 'transform' });
    }
    this.hovered.clear();
  }

  private reveal(): void {
    for (const [context, elements] of this.contexts) {
      if (elements.every(element => !element.isConnected)) { context.revert(); this.contexts.delete(context); }
    }
    for (const target of this.hovered) {
      if (!target.isConnected) { gsap.killTweensOf(target); this.hovered.delete(target); }
    }
    const fresh = Array.from(this.host.querySelectorAll<HTMLElement>(this.selector)).filter(target => {
      if (this.seen.has(target) || !target.getClientRects().length) return false;
      this.seen.add(target);
      return true;
    });
    if (this.appearance.reduceMotion() || !fresh.length) return;
    const visible = fresh.filter(target => target.getBoundingClientRect().top < innerHeight);
    const later = fresh.filter(target => !visible.includes(target));
    if (visible.length) this.animate(visible);
    later.forEach(target => this.animate([target], true));
  }

  private animate(elements: HTMLElement[], scroll = false): void {
    let context: gsap.Context;
    context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: () => { context.revert(); this.contexts.delete(context); },
        ...(scroll ? { scrollTrigger: { trigger: elements[0], start: 'top 96%', once: true } } : {}) });
      timeline.from(elements, { y: 14, opacity: 0, duration: 0.48,
        stagger: { amount: Math.min(elements.length * 0.035, 0.25) }, ease: 'power3.out' });
      const bars = elements.flatMap(target => Array.from(target.querySelectorAll<HTMLElement>('.progress-bar')));
      if (bars.length) timeline.from(bars, { scaleX: 0, transformOrigin: 'left', duration: 0.8, ease: 'power3.inOut' }, 0.15);
      const art = elements.flatMap(target => Array.from(target.querySelectorAll<SVGElement>('.banner-art')));
      if (art.length) timeline.from(art, { rotation: -12, scale: 0.85, opacity: 0, duration: 1.1, ease: 'power3.out' }, 0);
    }, this.host);
    this.contexts.set(context, elements);
  }

  private readonly hover = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || this.appearance.reduceMotion()) return;
    const target = (event.target as Element).closest<HTMLElement>('.btn, .theme-toggle, .quick-action');
    if (!target || target.matches(':disabled') || target.contains(event.relatedTarget as Node)) return;
    this.hovered.add(target);
    gsap.to(target, { y: -2, duration: 0.22, ease: 'power2.out', overwrite: 'auto' });
  };
  private readonly leave = (event: PointerEvent) => {
    const target = (event.target as Element).closest<HTMLElement>('.btn, .theme-toggle, .quick-action');
    if (!target || target.contains(event.relatedTarget as Node)) return;
    if (this.appearance.reduceMotion()) { gsap.set(target, { clearProps: 'transform' }); this.hovered.delete(target); return; }
    gsap.to(target, { y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform', overwrite: 'auto', onComplete: () => this.hovered.delete(target) });
  };
}
