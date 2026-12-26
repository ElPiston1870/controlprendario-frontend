import { PaginacionComponent } from '../../../core/components/paginacion/paginacion.component';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { HeaderComponent } from "../../../pages/components/header/header.component";
import { SidebarComponent } from "../../../pages/components/sidebar/sidebar.component";
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MovimientoService } from '../../services/movimiento.service';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { ListadoPaginado } from '../../../core/models/listado-paginado';
import { FiltrosConsulta } from '../../../core/models/pagina';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
@Component({
  selector: 'app-movimiento-lista',
  standalone: true,
  imports: [PaginacionComponent, ReactiveFormsModule, CommonModule, RouterModule, HeaderComponent, SidebarComponent, TranslateModule],
  templateUrl: './movimiento-lista.component.html',
  styleUrl: './movimiento-lista.component.css'
})
export class MovimientoListaComponent extends ListadoPaginado<any> implements OnInit {
  private movimientoService = inject(MovimientoService);
  private router = inject(Router);
  private translateService = inject(TranslateService);
  private fb = inject(FormBuilder);
  private fin = inject(DestroyRef);
  filtrosForm = this.fb.group({ tipoMovimiento: [''], fechaMovimiento: [''] });
  balance = { movimientos: 0, pagos: 0, prestamos: 0, activos: 0, interes: 0, total: 0 };
  get movimientosAPaginar(): any[] { return this.filas; }

  ngOnInit(): void {
    this.pageSize = 10;
    this.cargarPagina();
    this.cargarBalance();
    this.filtrosForm.valueChanges.pipe(takeUntilDestroyed(this.fin)).subscribe(() => {
      this.cargarPagina(this.filtrosForm.getRawValue(), true, 300);
    });
  }

  protected override consultar(page: number, size: number, filtros: FiltrosConsulta) {
    return this.movimientoService.obtenerPagina(page, size, filtros);
  }

  limpiarFiltros(): void {
    this.filtrosForm.reset({ tipoMovimiento: '', fechaMovimiento: '' }, { emitEvent: false });
    this.cargarPagina({}, true);
  }

  cargarBalance(): void {
    this.movimientoService.obtenerBalance().subscribe({
      next: (balance) => {
        this.balance = balance;
      },
      error: (error) => {
        console.error('Error al cargar el balance:', error);
      }
    });
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleString(this.translateService.currentLang);
  }

  formatMoney(amount: number): string {
    return new Intl.NumberFormat(this.translateService.currentLang, {
      style: 'currency',
      currency: 'COP'
    }).format(amount);
  }

  navigateToCreate(): void {
    this.router.navigate(['/movimientos/nuevo']);
  }
}