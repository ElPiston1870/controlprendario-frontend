import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, Input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslateModule } from '@ngx-translate/core';
import { finalize } from 'rxjs';
import { TipoPrestamoPago } from '../../../pagos/interfaces/pago-consulta.interface';
import { ReporteService } from '../../reporte.service';

@Component({
  selector: 'app-comprobante-pago-button',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  template: `
    <div class="d-flex flex-column align-items-start gap-2">
      <button type="button" class="btn btn-outline-primary" (click)="generar()"
        [disabled]="loading || !pagoId" [attr.aria-busy]="loading" data-testid="generar-comprobante">
        <i *ngIf="!loading" class="bi bi-file-earmark-pdf me-2" aria-hidden="true"></i>
        <span *ngIf="loading" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
        {{ (loading ? 'PAYMENT_RECEIPT.GENERATING' : 'PAYMENT_RECEIPT.GENERATE') | translate }}
      </button>
      <small *ngIf="error" class="text-danger" role="alert">{{ error | translate }}</small>
    </div>
  `
})
export class ComprobantePagoButtonComponent {
  @Input() pagoId: number | null = null;
  @Input() tipo: TipoPrestamoPago = 'vehiculos';
  private readonly reportes = inject(ReporteService);
  private readonly fin = inject(DestroyRef);
  loading = false;
  error = '';

  generar(): void {
    if (this.loading || !this.pagoId) return;
    this.error = '';
    // Reservar la pestaña durante el clic evita que el navegador bloquee la apertura asíncrona.
    const ventana = window.open('about:blank', '_blank');
    if (!ventana) {
      this.error = 'PAYMENT_RECEIPT.POPUP_BLOCKED';
      return;
    }
    ventana.opener = null;
    this.loading = true;
    let abierto = false;
    this.reportes.generarComprobantePago(this.pagoId, this.tipo).pipe(
      takeUntilDestroyed(this.fin),
      finalize(() => {
        this.loading = false;
        if (!abierto && !ventana.closed) ventana.close();
      })
    ).subscribe({
      next: blob => {
        if (ventana.closed) return;
        if (!blob.size || blob.type !== 'application/pdf') {
          this.error = 'PAYMENT_RECEIPT.ERROR';
          return;
        }
        const url = window.URL.createObjectURL(blob);
        try {
          ventana.location.href = url;
          abierto = true;
          // El visor necesita tiempo para cargar el PDF antes de liberar su URL.
          setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
        } catch {
          window.URL.revokeObjectURL(url);
          this.error = 'PAYMENT_RECEIPT.ERROR';
        }
      },
      error: error => {
        this.error = error.status === 404 ? 'PAYMENT_RECEIPT.NOT_FOUND' : 'PAYMENT_RECEIPT.ERROR';
      }
    });
  }
}
