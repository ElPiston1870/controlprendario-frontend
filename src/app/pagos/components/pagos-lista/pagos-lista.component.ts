import { PaginacionComponent } from '../../../core/components/paginacion/paginacion.component';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { SidebarComponent } from '../../../pages/components/sidebar/sidebar.component';
import { HeaderComponent } from '../../../pages/components/header/header.component';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { PagoService } from '../../services/pago.service';
import { enlacePrestamoDelPago, numeroPago, PagoConsulta, prestamoDelPago, TipoPrestamoPago } from '../../interfaces/pago-consulta.interface';

import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { ListadoPaginado } from '../../../core/models/listado-paginado';
import { FiltrosConsulta } from '../../../core/models/pagina';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
@Component({
  selector: 'app-pagos-lista',
  standalone: true,
  imports: [PaginacionComponent, FormsModule, TranslateModule, SidebarComponent, HeaderComponent, RouterModule, CommonModule, ReactiveFormsModule],
  templateUrl: './pagos-lista.component.html',
  styleUrl: './pagos-lista.component.css'
})
export class PagosListaComponent extends ListadoPaginado<PagoConsulta> implements OnInit {
  private fb = inject(FormBuilder);
  private pagoService = inject(PagoService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private translateService = inject(TranslateService);
  private fin = inject(DestroyRef);
  selectTable: TipoPrestamoPago = this.route.snapshot.queryParamMap.get('tipo') === 'maquinas' ? 'maquinas' : 'vehiculos';
  readonly tiposPago = ['CAPITAL', 'INTERES', 'MORA'];
  readonly metodosPago = ['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'];
  filtrosForm = this.fb.group({ nombreCliente: [''], fechaPago: [''], tipoPago: [''], metodoPago: [''] });
  get pagosAPaginar(): PagoConsulta[] { return this.filas; }

  ngOnInit(): void {
    this.cargarPagina();
    this.filtrosForm.valueChanges.pipe(takeUntilDestroyed(this.fin)).subscribe(() => {
      this.cargarPagina(this.filtrosForm.getRawValue(), true, 300);
    });
  }

  protected override consultar(page: number, size: number, filtros: FiltrosConsulta) {
    return this.pagoService.obtenerPagina(this.selectTable, page, size, filtros);
  }

  limpiarFiltros(): void {
    this.filtrosForm.reset({ nombreCliente: '', fechaPago: '', tipoPago: '', metodoPago: '' }, { emitEvent: false });
    this.cargarPagina({}, true);
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString(this.translateService.currentLang);
  }

  formatMoney(amount: number): string {
    return new Intl.NumberFormat(this.translateService.currentLang, {
      style: 'currency',
      currency: 'COP'
    }).format(amount);
  }

  enlacePago(pago: PagoConsulta): [string, number] {
    return ['idPago' in pago ? '/pagos/ver' : '/pagos/maquina/ver', numeroPago(pago)];
  }

  enlacePrestamo(pago: PagoConsulta): [string, number] { return enlacePrestamoDelPago(pago); }
  getIdPago(pago: PagoConsulta): number { return numeroPago(pago); }

  navigateToCreate(): void {
    this.router.navigate(['/pagos/nuevo']);
  }

  navigateToCrearMaquina(): void {
    this.router.navigate(['/pagos/new']);
  }

  onTableChange() {
    this.cargarPagina(this.filtrosForm.getRawValue(), true);
  }

  getId(pago: PagoConsulta): number { return enlacePrestamoDelPago(pago)[1]; }

  getNombre(pago: PagoConsulta): string {
    const cliente = prestamoDelPago(pago).cliente;
    return cliente ? `${cliente.nombres} ${cliente.apellidos}` : '—';
  }

  getNumerodocumento(pago: PagoConsulta): string {
    return prestamoDelPago(pago).cliente?.numeroDocumento || '—';
  }

}
