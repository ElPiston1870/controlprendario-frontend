import { NumeroAgrupadoDirective } from '../../../core/directives/numero-agrupado.directive';
import { tap } from 'rxjs';
import { Component, DestroyRef, inject, OnInit, ViewChild } from '@angular/core';
import { ClienteFormComponent } from '../../../clientes/components/cliente-form/cliente-form.component';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { PrestamoService } from '../../services/prestamo.service';
import { ClienteService } from '../../../clientes/services/cliente.service';
import { HeaderComponent } from "../../../pages/components/header/header.component";
import { SidebarComponent } from "../../../pages/components/sidebar/sidebar.component";
import { Cliente } from '../../../clientes/models/cliente.interface';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { busquedaDinamica } from '../../../core/search/busqueda-dinamica';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { PrestamoMaquinaService } from '../../services/prestamo-maquina.service';

@Component({
  selector: 'app-prestamos-crearagro',
  standalone: true,
  imports: [NumeroAgrupadoDirective, CommonModule, ReactiveFormsModule, ClienteFormComponent, HeaderComponent, SidebarComponent, TranslateModule],
  templateUrl: './prestamos-crear.component.html',
  styleUrl: './prestamos-crear.component.css'
})
export class PrestamosCrearAgroComponent implements OnInit{
  private fb = inject(FormBuilder);
  router = inject(Router);
  private prestamoMaquinaService = inject(PrestamoMaquinaService);
  private prestamoService = inject(PrestamoService);
  private clienteService = inject(ClienteService);
  private translateService = inject(TranslateService);
   
  tiposMaquinas: string[] = ['GUADAÑA', 'MOTOSIERRA', 'FUMIGADORA A MOTOR', 'OTRO'];
  modelosDisponibles: number[] = [];
  loanForm!: FormGroup;
  loading = false;
  error = '';
  successMessage = '';
  clientes: any[] = [];
  clienteSeleccionado: Cliente | null = null;
  clientesEncontrados: Cliente[] = [];
  buscadorControl = this.fb.control('');
  mostrarResultados = false;
  buscando = false;
  errorBusqueda = false;
  private fin = inject(DestroyRef);

  @ViewChild(ClienteFormComponent) clienteForm!: ClienteFormComponent;
      
  ngOnInit() {
    this.initializeForms();
    this.setupBuscadorClientes();
  }
  
 
   
  private setupBuscadorClientes(): void {
    busquedaDinamica(this.buscadorControl.valueChanges.pipe(tap(() => {
      this.clienteSeleccionado = null;
      this.loanForm.patchValue({ idCliente: '' }, { emitEvent: false });
    })),
      termino => this.clienteService.buscarClientes(termino, termino))
      .pipe(takeUntilDestroyed(this.fin)).subscribe(estado => {
        this.clientesEncontrados = estado.resultados;
        this.buscando = estado.buscando;
        this.errorBusqueda = estado.error;
        this.mostrarResultados = estado.termino.length >= 2 && !estado.buscando && !estado.error;
      });
  }

  onClienteCreado(cliente: Cliente) {
    this.seleccionarCliente(cliente);
    this.clientesEncontrados = [cliente];
  }

  seleccionarCliente(cliente: Cliente) {
    this.buscadorControl.setValue('');
    this.clienteSeleccionado = cliente;
    this.loanForm.patchValue({
      idCliente: cliente.idCliente
    });
    this.buscadorControl.setValue(
      `${cliente.nombres} ${cliente.apellidos} - ${cliente.numeroDocumento}`, 
      { emitEvent: false }
    );
    this.mostrarResultados = false;
  }

  limpiarSeleccion() {
    this.clienteSeleccionado = null;
    this.buscadorControl.setValue('');
    this.loanForm.patchValue({
      idCliente: ''
    });
  }

  private initializeForms() {
    this.loanForm = this.fb.group({
      idCliente: ['', Validators.required],
      tipoMaquina: ['', Validators.required],
      marcaMaquina: ['', Validators.required],
      montoPrestamo: ['', [Validators.required, Validators.min(0)]],
      tasaInteres: [5, [Validators.required, Validators.min(0), Validators.max(100)]],
      observaciones: ['']
    });
  }

  onSubmit() {
    if (this.loanForm.invalid) {
      this.markFormGroupTouched(this.loanForm);
      return;
    }

    this.loading = true;
    this.error = '';
    this.successMessage = '';

    const prestamoData = {
      idCliente: Number(this.loanForm.value.idCliente),
      tipoMaquina: this.loanForm.value.tipoMaquina,
      marcaMaquina:this.loanForm.value.marcaMaquina,
      montoPrestamo: Number(this.loanForm.value.montoPrestamo),
      tasaInteres: Number(this.loanForm.value.tasaInteres),
      observaciones: this.loanForm.value.observaciones || '',
      estadoPrestamo: 'ACTIVO',
    };

    this.prestamoMaquinaService.createPrestamoMaquina(prestamoData).subscribe({
      next: (response) => {
            console.log('Préstamo creado:', response);
            this.translateService.get('LOAN_CREATE.SUCCESS_MESSAGE').subscribe((res: string) => {
              this.successMessage = res;
            });
            this.loading = false;
            setTimeout(() => {
              this.prestamoService.ultimoId('maquina').subscribe({
                next: (ultimoId: number) => {
                  // Navega a la ruta con el último ID
                  this.router.navigate(['/prestamos/maquina/ver', ultimoId]);
                },
                error: (err) => {
                  console.error('Error al obtener el último ID', err);
                },
              });
            }, 1500);
      },
      error: (error) => {
            console.error('Error:', error);
            this.translateService.get('LOAN_CREATE.ERROR_MESSAGE').subscribe((res: string) => {
              this.error = error.message || res;
            });
            this.loading = false;
      }
    });
  }

  private markFormGroupTouched(formGroup: FormGroup) {
    Object.values(formGroup.controls).forEach(control => {
      control.markAsTouched();
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }  
}