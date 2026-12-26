import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { PrestamosCrearComponent } from '../../prestamos/components/prestamos-crear/prestamos-crear.component';
import { PrestamosCrearAgroComponent } from '../../prestamos/components/prestamos-crear-agro/prestamos-crear.component';
import { PrestamosEditarComponent } from '../../prestamos/components/prestamos-editar/prestamos-editar.component';
import { PrestamosMaquinaEditarComponent } from '../../prestamos/components/prestamos-editar-agro/prestamos-editar.component';
import { PagosCrearComponent } from '../../pagos/components/pagos-crear/pagos-crear.component';
import { PagosCrearMaquinaComponent } from '../../pagos/components/pagos-crear-maquina/pagos-crear.component';
import { MovimientosCrearComponent } from '../../movimientos/components/movimiento-crear/movimiento-crear.component';
import { ClienteFormComponent } from '../../clientes/components/cliente-form/cliente-form.component';
import { environment } from '../enviroment';

describe('Formato de números en los formularios de la aplicación', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const formularios: { tipo: Type<unknown>; formulario: string; campo: string }[] = [
    { tipo: PrestamosCrearComponent, formulario: 'loanForm', campo: 'montoPrestamo' },
    { tipo: PrestamosCrearAgroComponent, formulario: 'loanForm', campo: 'montoPrestamo' },
    { tipo: PrestamosEditarComponent, formulario: 'loanForm', campo: 'montoPrestamo' },
    { tipo: PrestamosMaquinaEditarComponent, formulario: 'loanForm', campo: 'montoPrestamo' },
    { tipo: PagosCrearComponent, formulario: 'pagoForm', campo: 'montoPagado' },
    { tipo: PagosCrearMaquinaComponent, formulario: 'pagoForm', campo: 'montoPagado' },
    { tipo: MovimientosCrearComponent, formulario: 'movimientoForm', campo: 'monto' }
  ];

  for (const caso of formularios) {
    it(`${caso.tipo.name}: muestra miles y conserva el importe como número`, () => {
      const fixture = TestBed.createComponent(caso.tipo);
      fixture.detectChanges();
      const input: HTMLInputElement = fixture.nativeElement.querySelector(`[formControlName="${caso.campo}"]`);
      const formulario = (fixture.componentInstance as Record<string, FormGroup>)[caso.formulario];
      expect(input.type).toBe('text');
      formulario.get(caso.campo)!.setValue(1223131212);
      expect(input.value).toBe('1.223.131.212');
      input.value = '9876543';
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '9876543' }));
      expect(input.value).toBe('9.876.543');
      expect(formulario.get(caso.campo)!.value).toBe(9876543);
      expect(typeof formulario.get(caso.campo)!.value).toBe('number');
    });
  }

  it('las tasas siguen siendo porcentajes y el cilindraje sigue siendo una cantidad', () => {
    const fixture = TestBed.createComponent(PrestamosCrearComponent);
    fixture.detectChanges();
    const tasa: HTMLInputElement = fixture.nativeElement.querySelector('[formControlName="tasaInteres"]');
    tasa.value = '5,5'; tasa.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    expect(fixture.componentInstance.loanForm.get('tasaInteres')!.value).toBe(5.5);
    expect(fixture.componentInstance.loanForm.get('tasaInteres')!.valid).toBeTrue();
    tasa.value = '101'; tasa.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    expect(fixture.componentInstance.loanForm.get('tasaInteres')!.hasError('max')).toBeTrue();
    fixture.componentInstance.vehicleForm.get('cilindraje')!.setValue(12500);
    const cilindraje: HTMLInputElement = fixture.nativeElement.querySelector('[formControlName="cilindraje"]');
    expect(cilindraje.value).toBe('12.500');
    expect(fixture.componentInstance.vehicleForm.get('cilindraje')!.value).toBe(12500);
  });

  it('envía movimientos con un monto numérico y sin puntos en la API', () => {
    const fixture = TestBed.createComponent(MovimientosCrearComponent);
    fixture.detectChanges();
    fixture.componentInstance.movimientoForm.get('tipoMovimiento')!.setValue('ENTRADA');
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[formControlName="monto"]');
    input.value = '1234567,89';
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    fixture.componentInstance.onSubmit();
    const guardar = http.expectOne(`${environment.apiUrl}/movimientos`);
    expect(guardar.request.body.monto).toBe(1234567.89);
    expect(typeof guardar.request.body.monto).toBe('number');
    guardar.flush({}, { status: 500, statusText: 'Error' });
  });

  it('envía documentos como texto sin separadores y sin perder ceros iniciales', () => {
    const fixture = TestBed.createComponent(ClienteFormComponent);
    fixture.detectChanges();
    fixture.componentInstance.clienteForm.patchValue({ nombres: 'Ana', apellidos: 'Perez', ciudad: 'Bogotá', telefono: '3001234567' });
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[formControlName="numeroDocumento"]');
    input.value = '0012345678';
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    expect(input.value).toBe('0.012.345.678');
    fixture.componentInstance.onSubmit();
    const guardar = http.expectOne(`${environment.apiUrl}/clientes`);
    expect(guardar.request.body.numeroDocumento).toBe('0012345678');
    guardar.flush({ ...guardar.request.body, idCliente: 1 });
  });
});
