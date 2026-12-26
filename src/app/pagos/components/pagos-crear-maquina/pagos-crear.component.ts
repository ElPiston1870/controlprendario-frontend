import { NumeroAgrupadoDirective } from '../../../core/directives/numero-agrupado.directive';
import { catchError, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HeaderComponent } from '../../../pages/components/header/header.component';
import { SidebarComponent } from '../../../pages/components/sidebar/sidebar.component';
import { PagoService } from '../../services/pago.service';
import { PrestamoService } from '../../../prestamos/services/prestamo.service';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { busquedaDinamica } from '../../../core/search/busqueda-dinamica';
import { numeroPago } from '../../interfaces/pago-consulta.interface';
import { PrestamoSeleccionado  } from '../../interfaces/pago.interface';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Prestamo, PrestamoMaquinaResponse } from '../../../prestamos/models/prestamo.interface';

@Component({
  selector: 'app-pagos-crearagro',
  standalone: true,
  imports: [NumeroAgrupadoDirective,
    CommonModule,
    ReactiveFormsModule,
    HeaderComponent,
    SidebarComponent,
    TranslateModule
  ],
  templateUrl: './pagos-crear.component.html',
  styleUrl: './pagos-crear.component.css'
})
export class PagosCrearMaquinaComponent implements OnInit{

  private fb = inject(FormBuilder);
  private pagoService = inject(PagoService);
  private prestamoService = inject(PrestamoService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private translateService = inject(TranslateService);

  pagoForm: FormGroup;
  prestamosEncontrados: any[] = [];
  prestamoSeleccionado: PrestamoSeleccionado | null = null;
  loading = false;
  cargandoPrestamo = false;
  error = '';
  success = '';
  buscando = false;
  errorBusqueda = false;
  busquedaRealizada = false;
  private fin = inject(DestroyRef);

  readonly tiposPago = ['CAPITAL', 'INTERES'];
  readonly metodosPago = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];

  constructor() {
    this.pagoForm = this.fb.group({
      busquedaPrestamo: ['', Validators.required],
      idPrestamoMaquina: ['', Validators.required],
      montoPagado: ['', [Validators.required, Validators.min(0)]],
      tipoPago: ['', Validators.required],
      metodoPago: ['EFECTIVO', Validators.required],
      observaciones: ['']
    });

     // Configurar la búsqueda de préstamos
    busquedaDinamica(this.pagoForm.get('busquedaPrestamo')!.valueChanges.pipe(tap(() => {
      this.prestamoSeleccionado = null;
      this.pagoForm.patchValue({ idPrestamoMaquina: '' }, { emitEvent: false });
    })),
      termino => this.prestamoService.buscarPrestamos('maquina', termino, ''), 1)
      .pipe(takeUntilDestroyed(this.fin)).subscribe(estado => {
        this.prestamosEncontrados = estado.resultados;
        this.buscando = estado.buscando;
        this.errorBusqueda = estado.error;
        this.busquedaRealizada = !!estado.termino && !estado.buscando && !estado.error;
      });
  }

  ngOnInit(): void {
    this.route.queryParamMap.pipe(
      map(params => params.get('prestamoId')),
      distinctUntilChanged(),
      switchMap(valor => {
        this.cargandoPrestamo = false;
        if (valor === null) return of(null);
        this.error = '';
        // El identificador en la URL permite recuperar el contexto incluso al recargar.
        this.pagoForm.get('busquedaPrestamo')!.setValue('');
        const id = Number(valor);
        if (!/^\d+$/.test(valor) || !Number.isSafeInteger(id) || id < 1) {
          this.error = this.translateService.instant('PAYMENT_CONTEXT.INVALID_ID');
          return of(null);
        }
        this.cargandoPrestamo = true;
        return this.prestamoService.getPrestamoPorId(id).pipe(catchError(error => {
          this.error = this.translateService.instant(error.status === 400 || error.status === 404
            ? 'PAYMENT_CONTEXT.NOT_FOUND' : 'PAYMENT_CONTEXT.ERROR_LOADING');
          return of(null);
        }));
      }),
      takeUntilDestroyed(this.fin)
    ).subscribe(prestamo => {
      this.cargandoPrestamo = false;
      if (prestamo) this.seleccionarPrestamo(prestamo);
    });
  }

  seleccionarPrestamo(prestamo: any): void {
    this.error = '';
    this.pagoForm.get('busquedaPrestamo')!.setValue('');
    this.prestamoSeleccionado = prestamo;
    this.prestamoSeleccionado = {...prestamo, totalPagado: prestamo.capitalPagado! + prestamo.interesPagado!, totalPendiente: prestamo.capitalPendiente! + prestamo.interesPendiente!}
    this.pagoForm.patchValue({
      idPrestamoMaquina: prestamo.idPrestamoMaquina,
      busquedaPrestamo: `${prestamo.cliente.nombres} ${prestamo.cliente.apellidos}`
    }, { emitEvent: false });
    this.prestamosEncontrados = [];

    
  }

  onSubmit(): void {
    if (this.loading || this.cargandoPrestamo) return;
    if (this.pagoForm.valid && this.prestamoSeleccionado) {
      this.loading = true;
      this.error = '';
      this.success = '';

      const montoIngresado = this.pagoForm.value.montoPagado;
      const tipoPago = this.pagoForm.value.tipoPago;
      let montoPendiente = 0;

      // Calcular monto pendiente según tipo de pago
      switch(tipoPago) {
        case 'CAPITAL':
          montoPendiente = this.prestamoSeleccionado.capitalPendiente;
          break;
        case 'INTERES':
          montoPendiente = this.prestamoSeleccionado.interesPendiente;
          break;
      }

      // Validar que el monto no exceda lo pendiente
      if (montoIngresado > montoPendiente) {
        this.translateService.get('PAYMENT_CREATE.AMOUNT_EXCEEDS_PENDING', {
          amount: this.formatMoney(montoIngresado),
          pending: this.formatMoney(montoPendiente)
        }).subscribe((res: string) => {
          this.error = res;
        });
        this.loading = false;
        return;
      }

      const pago = {
        prestamoMaquina: {
          idPrestamoMaquina: this.pagoForm.value.idPrestamoMaquina
        },
        montoPagado: montoIngresado,
        tipoPago: tipoPago,
        metodoPago: this.pagoForm.value.metodoPago,
        observaciones: this.pagoForm.value.observaciones
      };

      this.pagoService.crearPago('maquinas', pago).pipe(takeUntilDestroyed(this.fin)).subscribe({
        next: (response) => {
          this.translateService.get('PAYMENT_CREATE.SUCCESS_MESSAGE').subscribe((res: string) => {
            this.success = res;
          });
          this.loading = false;
          this.router.navigate(['/pagos/maquina/ver', numeroPago(response)]);
        },
        error: (error) => {
          this.translateService.get('PAYMENT_CREATE.ERROR_REGISTERING').subscribe((res: string) => {
            this.error = error.error || res;
          });
          this.loading = false;
        }
      });
    } else {
      this.translateService.get('PAYMENT_CREATE.FILL_ALL_FIELDS').subscribe((res: string) => {
        this.error = res;
      });
    }
  }

  limpiarFormulario(): void {
    if (this.loading || this.cargandoPrestamo) return;
    this.pagoForm.reset();
    this.prestamoSeleccionado = null;
    this.prestamosEncontrados = [];
    this.error = '';
    this.success = '';
  }

  cancelar(): void {
    this.router.navigate(['/prestamos']);
  }

  // Helper para formatear moneda
  formatMoney(amount: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP'
    }).format(amount);
  }
}
