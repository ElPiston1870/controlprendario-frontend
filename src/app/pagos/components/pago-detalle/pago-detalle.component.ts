import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, catchError, combineLatest, of, switchMap, tap } from 'rxjs';
import { HeaderComponent } from '../../../pages/components/header/header.component';
import { SidebarComponent } from '../../../pages/components/sidebar/sidebar.component';
import { PagoService } from '../../services/pago.service';
import { ComprobantePagoButtonComponent } from '../../../reports/components/comprobante-pago-button/comprobante-pago-button.component';
import { enlacePrestamoDelPago, numeroPago, PagoConsulta, prestamoDelPago, TipoPrestamoPago } from '../../interfaces/pago-consulta.interface';

@Component({
  selector: 'app-pago-detalle',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule, HeaderComponent, SidebarComponent, ComprobantePagoButtonComponent],
  templateUrl: './pago-detalle.component.html',
  styleUrl: './pago-detalle.component.css'
})
export class PagoDetalleComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly pagos = inject(PagoService);
  private readonly traducciones = inject(TranslateService);
  private readonly fin = inject(DestroyRef);
  private readonly recargar = new BehaviorSubject<void>(undefined);
  pago: PagoConsulta | null = null;
  tipoPrestamo: TipoPrestamoPago = 'vehiculos';
  loading = true;
  error = '';
  noEncontrado = false;

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.data, this.recargar]).pipe(
      tap(() => {
        this.loading = true;
        this.error = '';
        this.noEncontrado = false;
        this.pago = null;
      }),
      switchMap(([params, data]) => {
        this.tipoPrestamo = data['tipoPrestamo'] === 'maquinas' ? 'maquinas' : 'vehiculos';
        const valor = params.get('id') ?? '';
        const id = Number(valor);
        if (!/^\d+$/.test(valor) || !Number.isSafeInteger(id) || id < 1) {
          this.noEncontrado = true;
          this.error = this.traducciones.instant('PAYMENT_DETAIL.INVALID_ID');
          return of(null);
        }
        return this.pagos.obtenerPorId(this.tipoPrestamo, id).pipe(catchError(error => {
          this.noEncontrado = error.status === 404;
          this.error = this.traducciones.instant(this.noEncontrado ? 'PAYMENT_DETAIL.NOT_FOUND' : 'PAYMENT_DETAIL.ERROR_LOADING');
          return of(null);
        }));
      }),
      takeUntilDestroyed(this.fin)
    ).subscribe(pago => {
      this.pago = pago;
      this.loading = false;
    });
  }

  reintentar(): void { this.recargar.next(); }
  get idPago(): number | null { return this.pago ? numeroPago(this.pago) : null; }
  get prestamo() { return this.pago ? prestamoDelPago(this.pago) : null; }
  get cliente() { return this.prestamo?.cliente; }
  get enlacePrestamo() { return this.pago ? enlacePrestamoDelPago(this.pago) : null; }
  get idPrestamo(): number | null { return this.enlacePrestamo?.[1] ?? null; }
  get consultaLista() { return { tipo: this.tipoPrestamo }; }
  get garantia(): string {
    const prestamo = this.prestamo;
    if (!prestamo) return '—';
    return ('vehiculo' in prestamo
      ? [prestamo.vehiculo?.marca, prestamo.vehiculo?.linea, prestamo.vehiculo?.placa]
      : [prestamo.tipoMaquina, prestamo.marcaMaquina]).filter(Boolean).join(' · ') || '—';
  }

  formatMoney(monto: number): string {
    return new Intl.NumberFormat(this.traducciones.currentLang || 'es-CO', {
      style: 'currency', currency: 'COP'
    }).format(monto);
  }

  formatDate(fecha: string): string {
    return new Date(fecha).toLocaleString(this.traducciones.currentLang || 'es-CO', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }
}
