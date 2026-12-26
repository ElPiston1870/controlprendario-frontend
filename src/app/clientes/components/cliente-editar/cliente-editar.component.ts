import { NumeroAgrupadoDirective } from '../../../core/directives/numero-agrupado.directive';
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ClienteService } from '../../services/cliente.service';
import { inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Cliente } from '../../models/cliente.interface';

@Component({
  selector: 'app-cliente-editar',
  standalone: true,
  imports: [NumeroAgrupadoDirective, CommonModule, ReactiveFormsModule, RouterModule, TranslateModule],
  templateUrl: './cliente-editar.component.html',
  styleUrl: './cliente-editar.component.css'
})
export class ClienteEditarComponent implements OnChanges {
  @Input() clienteId?: number;  
  @Input() modalId : string = '';
  @Input() cliente?: Cliente;
  @Output() clienteActualizado = new EventEmitter<Cliente>();

  private fb = inject(FormBuilder);
  private clienteService = inject(ClienteService);
  private translateService = inject(TranslateService);

  clienteEditar: FormGroup = this.fb.group({
    tipoDocumento: ['CEDULA', Validators.required],
    numeroDocumento: ['', Validators.required],
    nombres: ['', Validators.required],
    apellidos: ['', Validators.required],
    fechaNacimiento: [''],
    direccion: [''],
    ciudad: ['', Validators.required],
    telefono: ['', Validators.required],
    email: ['', Validators.email]
  });

  ngOnChanges() {
    // La página ya contiene estos datos: no hacer una petición adicional por cada fila.
    if (this.cliente) {
      this.clienteEditar.patchValue(this.cliente);
    } else if (this.clienteId) {
      this.cargarCliente(this.clienteId);
    }
  }

  private cargarCliente(id: number) {
    this.clienteService.obtenerClientePorId(id).subscribe({
      next: (cliente) => {
        this.clienteEditar.patchValue({
          tipoDocumento: cliente.tipoDocumento,
          numeroDocumento: cliente.numeroDocumento,
          nombres: cliente.nombres,
          apellidos: cliente.apellidos,
          fechaNacimiento: cliente.fechaNacimiento,
          direccion: cliente.direccion,
          ciudad: cliente.ciudad,
          telefono: cliente.telefono,
          email: cliente.email
        });
      },
      error: (error) => {
        console.error('Error al cargar cliente', error);
        this.translateService.get('CLIENT_EDIT.ERROR_LOADING').subscribe((res: string) => {
          console.error(res);
        });
      }
    });
  }

  onSubmit(): void {
    if (this.clienteEditar.valid && this.clienteId) {
      this.clienteService.actualizarCliente(this.clienteId, this.clienteEditar.value).subscribe({
        next: (response) => {
          console.log('Cliente actualizado', response);
          this.translateService.get('CLIENT_EDIT.SUCCESS_UPDATE').subscribe((res: string) => {
            console.log(res);
          });
          this.cerrarModal();
          this.clienteActualizado.emit(response);
        },
        error: (error) => {
          console.error('Error al actualizar', error);
          this.translateService.get('CLIENT_EDIT.ERROR_UPDATE').subscribe((res: string) => {
            console.error(res);
          });
        }
      });
    }
  }

  cerrarModal() {
    document.getElementById(this.modalId)
      ?.querySelector<HTMLButtonElement>('[data-bs-dismiss="modal"]')?.click();
  }
}
