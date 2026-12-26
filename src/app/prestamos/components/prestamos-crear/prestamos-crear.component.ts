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

@Component({
  selector: 'app-prestamos-crear',
  standalone: true,
  imports: [NumeroAgrupadoDirective, CommonModule, ReactiveFormsModule, ClienteFormComponent, HeaderComponent, SidebarComponent, TranslateModule],
  templateUrl: './prestamos-crear.component.html',
  styleUrl: './prestamos-crear.component.css'
})
export class PrestamosCrearComponent implements OnInit{
  private fb = inject(FormBuilder);
  router = inject(Router);
  private prestamoService = inject(PrestamoService);
  private clienteService = inject(ClienteService);
  private translateService = inject(TranslateService);
   
  tiposVehiculo: string[] = ['AUTOMOVIL', 'MOTOCICLETA', 'CAMIONETA', 'CAMION'];
  modelosDisponibles: number[] = [];
  vehicleForm!: FormGroup;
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
    this.initializeModelosDisponibles();
    this.setupBuscadorClientes();
  }
  
  private initializeModelosDisponibles() {
    const currentYear = new Date().getFullYear();
    const startYear = currentYear - 44;
    this.modelosDisponibles = Array.from(
        { length: currentYear - startYear + 1 },
        (_, index) => currentYear - index
    ).sort((a, b) => b - a);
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
    this.vehicleForm = this.fb.group({
      tipoVehiculo: ['MOTOCICLETA', Validators.required],
      marca: ['', Validators.required],
      linea: ['', Validators.required],
      modelo: ['', [Validators.required, Validators.min(1900), Validators.max(new Date().getFullYear())]],
      placa: ['', [Validators.required, Validators.pattern('[A-Za-z0-9]+')]],
      cilindraje: ['', [Validators.required, Validators.min(0)]],
      color: ['', Validators.required],
      numeroMotor: ['', Validators.required],
      numeroChasis: ['', Validators.required],
      sitioMatricula: ['', Validators.required],
      fechaMatricula: ['', Validators.required],
      propietario: ['', Validators.required],
      numeroDocumentoPropietario: ['', Validators.required]
    });

    this.loanForm = this.fb.group({
      idCliente: ['', Validators.required],
      montoPrestamo: ['', [Validators.required, Validators.min(0)]],
      tasaInteres: [5, [Validators.required, Validators.min(0), Validators.max(100)]],
      observaciones: ['']
    });
  }

  onSubmit() {
    if (this.vehicleForm.invalid || this.loanForm.invalid) {
      this.markFormGroupTouched(this.vehicleForm);
      this.markFormGroupTouched(this.loanForm);
      return;
    }

    this.loading = true;
    this.error = '';
    this.successMessage = '';

    const fechaMatriculaDate = new Date(this.vehicleForm.value.fechaMatricula);
    const prestamoData = {
      idCliente: Number(this.loanForm.value.idCliente),
      montoPrestamo: Number(this.loanForm.value.montoPrestamo),
      tasaInteres: Number(this.loanForm.value.tasaInteres),
      observaciones: this.loanForm.value.observaciones || '',
      estadoPrestamo: 'ACTIVO',
      vehiculo: {
            tipoVehiculo: this.vehicleForm.value.tipoVehiculo,
            marca: this.vehicleForm.value.marca.toUpperCase(),
            linea: this.vehicleForm.value.linea.toUpperCase(),
            modelo: Number(this.vehicleForm.value.modelo),
            placa: this.vehicleForm.value.placa.toUpperCase(),
            cilindraje: Number(this.vehicleForm.value.cilindraje),
            color: this.vehicleForm.value.color.toUpperCase(),
            numeroMotor: this.vehicleForm.value.numeroMotor.toUpperCase(),
            numeroChasis: this.vehicleForm.value.numeroChasis.toUpperCase(),
            sitioMatricula: this.vehicleForm.value.sitioMatricula.toUpperCase(),
            fechaMatricula: fechaMatriculaDate.toISOString().split('T')[0],
            propietario: this.vehicleForm.value.propietario.toUpperCase(),
            numeroDocumentoPropietario: this.vehicleForm.value.numeroDocumentoPropietario
      }
    };

    this.prestamoService.createPrestamo(prestamoData).subscribe({
      next: (response) => {
            console.log('Préstamo creado:', response);
            this.translateService.get('LOAN_CREATE.SUCCESS_MESSAGE').subscribe((res: string) => {
              this.successMessage = res;
            });
            this.loading = false;
            setTimeout(() => {
              this.prestamoService.ultimoId('vehiculo').subscribe({
                next: (ultimoId: number) => {
                  // Navega a la ruta con el último ID
                  this.router.navigate(['/prestamos/ver', ultimoId]);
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