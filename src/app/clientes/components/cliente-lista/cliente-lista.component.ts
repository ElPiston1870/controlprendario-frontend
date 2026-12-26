import { PaginacionComponent } from '../../../core/components/paginacion/paginacion.component';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { RouterModule, Router } from '@angular/router';
import { ClienteService } from '../../services/cliente.service';
import { Cliente } from '../../models/cliente.interface';
import { HeaderComponent } from "../../../pages/components/header/header.component";
import { SidebarComponent } from "../../../pages/components/sidebar/sidebar.component";
import { ClienteFormComponent } from "../cliente-form/cliente-form.component";
import { ClienteEditarComponent } from "../cliente-editar/cliente-editar.component";
import { FormsModule } from '@angular/forms';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { LoggerService } from '../../../core/services/logger.service';

import { ListadoPaginado } from '../../../core/models/listado-paginado';
import { FiltrosConsulta } from '../../../core/models/pagina';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
@Component({
  selector: 'app-cliente-lista',
  standalone: true,
  imports: [PaginacionComponent, FormsModule, CommonModule, RouterModule, HeaderComponent, SidebarComponent, ClienteFormComponent, ClienteEditarComponent, TranslateModule],
  templateUrl: './cliente-lista.component.html',
  styleUrl: './cliente-lista.component.css'
})
export class ClienteListaComponent extends ListadoPaginado<Cliente> implements OnInit {
  private clienteService = inject(ClienteService);
  private router = inject(Router);
  private translateService = inject(TranslateService);
  private logger = inject(LoggerService);
  selectedClienteId?: number;
  nombreBusqueda = '';
  documentoBusqueda = '';
  get clientesAPaginar(): Cliente[] { return this.filas; }

  ngOnInit(): void { this.cargarPagina(); }
  actualizarLista(): void { this.cargarPagina(); }
  cargarClientes(): void { this.cargarPagina(); }

  protected override consultar(page: number, size: number, filtros: FiltrosConsulta) {
    return this.clienteService.obtenerPagina(page, size, filtros);
  }

  editarCliente(id: number): void {
    this.router.navigate(['/clientes/editar', id]);
  }

  verCliente(id: number): void {
    this.router.navigate(['/clientes/ver', id]);
  }

  eliminarCliente(id: number): void {
    this.translateService.get('CLIENTS.CONFIRM_DELETE').subscribe((res: string) => {
      if (confirm(res)) {
        this.clienteService.eliminarCliente(id).subscribe({
          next: () => {
            this.cargarClientes();
          },
          error: (error) => {
            this.logger.error('Error al eliminar cliente', error);
            
          }
        });
      }
    });
  }

  setSelectedCliente(id: number): void {
    this.selectedClienteId = id;
  }

  buscarClientes(dinamica = false): void {
    this.cargarPagina({ nombre: this.nombreBusqueda, numeroDocumento: this.documentoBusqueda }, true, dinamica ? 300 : 0);
  }

  limpiarBusqueda(): void {
    this.nombreBusqueda = '';
    this.documentoBusqueda = '';
    this.cargarPagina({}, true);
  }
}
