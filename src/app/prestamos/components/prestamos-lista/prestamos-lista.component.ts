import { PaginacionComponent } from '../../../core/components/paginacion/paginacion.component';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { HeaderComponent } from "../../../pages/components/header/header.component";
import { SidebarComponent } from "../../../pages/components/sidebar/sidebar.component";
import { RouterModule, Router } from '@angular/router';
import { CommonModule, DecimalPipe } from '@angular/common';
import { Maquina, Prestamo, PrestamoBase, PrestamoConResumen } from '../../models/prestamo.interface';
import { PrestamoService } from '../../services/prestamo.service';
import { ClienteService } from '../../../clientes/services/cliente.service';
import { map } from 'rxjs';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { ListadoPaginado } from '../../../core/models/listado-paginado';
import { FiltrosConsulta } from '../../../core/models/pagina';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
@Component({
    selector: 'app-prestamos-lista',
    standalone: true,
    imports: [PaginacionComponent, CommonModule, HeaderComponent, SidebarComponent, RouterModule, DecimalPipe, ReactiveFormsModule, TranslateModule, FormsModule],
    templateUrl: './prestamos-lista.component.html',
    styleUrl: './prestamos-lista.component.css'
})
export class PrestamosListaComponent extends ListadoPaginado<PrestamoBase> implements OnInit {
  private router = inject(Router);
  private prestamoService = inject(PrestamoService);
  private fb = inject(FormBuilder);
  private translateService = inject(TranslateService);
  private fin = inject(DestroyRef);
  selectTable = 'vehiculos';
  estadosPrestamo = ['ACTIVO', 'PENDIENTE', 'VENCIDO', 'PAGADO'];
  filtrosForm = this.fb.group({
    numeroPrestamo: [''], nombreCliente: [''], fechaCreacion: [''],
    fechaVencimiento: [''], estado: ['']
  });

  get prestamosAPaginar(): PrestamoBase[] { return this.filas; }

  ngOnInit(): void {
    this.cargarPagina();
    this.filtrosForm.valueChanges.pipe(takeUntilDestroyed(this.fin)).subscribe(() => {
      this.cargarPagina(this.filtrosForm.getRawValue(), true, 300);
    });
  }

  protected override consultar(page: number, size: number, filtros: FiltrosConsulta) {
    return this.prestamoService.obtenerPagina(this.selectTable, page, size, filtros).pipe(
      map(pagina => ({ ...pagina, content: pagina.content.map(prestamo => ({
        ...prestamo,
        totalPagar: prestamo.montoPrestamo,
        totalAbonado: (prestamo.capitalPagado || 0) + (prestamo.interesPagado || 0),
        saldoPendiente: prestamo.montoPrestamo - (prestamo.capitalPagado || 0) + (prestamo.interesPendiente || 0)
      })) }))
    );
  }

  loadPrestamos(): void { this.cargarPagina(); }

  limpiarFiltros(): void {
    this.filtrosForm.reset({ numeroPrestamo: '', nombreCliente: '', fechaCreacion: '', fechaVencimiento: '', estado: '' }, { emitEvent: false });
    this.cargarPagina({}, true);
  }

    deletePrestamo(item: PrestamoBase) {
      this.translateService.get('LOANS.CONFIRM_DELETE').subscribe((res: string) => {
          if (confirm(res)) {
            const id = this.getId(item);
            
              this.prestamoService.deletePrestamo(this.selectTable,id!).subscribe({
                  next: () => {
                      this.cargarPagina();
                  },
                  error: (error) => {
                      console.error('Error deleting loan:', error);
                      this.translateService.get('LOANS.ERROR_DELETE').subscribe((res: string) => {
                          this.error = res;
                      });
                  }
              });
            
          }
      });
    }

    formatDate(date: string | Date): string {
      if (!date) return '';
      return new Date(date).toLocaleDateString();
    }
  
    calculateTotal(montoPrestamo: number): number {
      return montoPrestamo;
    }
  
    calculateIntereses(montoPrestamo: number, tasaInteres: number): number {
      const interesTotal = this.prestamoService.calcularInteresTotal(montoPrestamo, tasaInteres);
      return interesTotal;
    }

    verPrestamo(item: PrestamoBase): void {
      const id = this.getId(item);
      if(this.selectTable === 'vehiculos'){
        if(id){
          this.router.navigate(['/prestamos/ver', id]);
        }
      }else if(this.selectTable === 'maquinas'){
        if(id){
          this.router.navigate(['/prestamos/maquina/ver', id]);
        }
      }
    }

    navigateToEdit(item: PrestamoBase) {
      const id = this.getId(item);
      if(this.selectTable === 'vehiculos'){
        if(id){
          this.router.navigate(['/prestamos/edit', id]);
        }
      }else if(this.selectTable === 'maquinas'){
        if(id){
          this.router.navigate(['/prestamos/editar', id]);
        }
      }
    }
  
    navigateToCreate() {
      this.router.navigate(['/prestamos/nuevo']);
    }
    navigateToCreateA() {
      this.router.navigate(['/prestamos/new']);
    }
    
  onTableChange() {
    this.cargarPagina(this.filtrosForm.getRawValue(), true);
  }
  
  getId(item: PrestamoBase): number | undefined {
    return this.selectTable === 'vehiculos' 
        ? (item as Prestamo).idPrestamo 
        : (item as Maquina).idPrestamoMaquina;
  }
  
}