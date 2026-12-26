import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { NumeroAgrupadoDirective } from './numero-agrupado.directive';

@Component({ standalone: true, imports: [ReactiveFormsModule, NumeroAgrupadoDirective], template: `
  <input id="importe" type="text" appNumeroAgrupado inputmode="decimal" [formControl]="importe">
  <input id="documento" type="text" appNumeroAgrupado="identificador" [formControl]="documento">
` })
class FormatoHostComponent {
  importe = new FormControl<number | null>(null, [Validators.required, Validators.min(0)]);
  documento = new FormControl('', Validators.required);
}

describe('Formato visual de números', () => {
  let fixture: ComponentFixture<FormatoHostComponent>;
  let input: HTMLInputElement;
  beforeEach(() => {
    fixture = TestBed.createComponent(FormatoHostComponent);
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('#importe');
  });

  function escribir(texto: string, data: string | null = null, inputType = 'insertText', cursor = texto.length) {
    input.value = texto;
    input.setSelectionRange(cursor, cursor);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, data, inputType }));
  }
  function pegar(texto: string, destino = input) {
    const datos = new DataTransfer(); datos.setData('text/plain', texto);
    destino.setSelectionRange(0, destino.value.length);
    destino.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: datos }));
  }

  it('muestra puntos de miles y mantiene un número sin separadores en el formulario', () => {
    escribir('1223131212');
    expect(input.value).toBe('1.223.131.212');
    expect(fixture.componentInstance.importe.value).toBe(1223131212);
    expect(typeof fixture.componentInstance.importe.value).toBe('number');
  });

  it('formatea valores precargados y actualizaciones programáticas sin cambiar el valor', () => {
    const control = fixture.componentInstance.importe;
    const cambios = jasmine.createSpy(); control.valueChanges.subscribe(cambios);
    control.setValue(1234567.89);
    expect(input.value).toBe('1.234.567,89');
    expect(control.value).toBe(1234567.89);
    expect(cambios).toHaveBeenCalledTimes(1);
    control.setValue(0); expect(input.value).toBe('0');
    control.reset(); expect(input.value).toBe(''); expect(control.hasError('required')).toBeTrue();
  });

  it('acepta centavos con coma y conserva ceros decimales durante la edición', () => {
    escribir('1234,50');
    expect(input.value).toBe('1.234,50');
    expect(fixture.componentInstance.importe.value).toBe(1234.5);
    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('1.234,50');
    expect(fixture.componentInstance.importe.touched).toBeTrue();
  });

  it('acepta el punto del teclado decimal sin convertir centavos en miles', () => {
    fixture.componentInstance.importe.setValue(1234);
    escribir('1.234.', '.', 'insertText');
    expect(input.value).toBe('1.234,');
    escribir('1.234,5', '5');
    expect(fixture.componentInstance.importe.value).toBe(1234.5);
  });

  it('pega pesos formateados, decimales sin formato y números en formato internacional', () => {
    for (const [texto, valor, visual] of [
      ['$ 1.223.131.212 COP', 1223131212, '1.223.131.212'],
      ['1.234.567,89', 1234567.89, '1.234.567,89'],
      ['1234.56', 1234.56, '1.234,56'],
      ['1,234,567.89', 1234567.89, '1.234.567,89'],
      ['1,234,567', 1234567, '1.234.567']
    ] as const) {
      pegar(texto); expect(input.value).toBe(visual); expect(fixture.componentInstance.importe.value).toBe(valor);
    }
  });

  it('mantiene el cursor al editar en medio de un importe', () => {
    fixture.componentInstance.importe.setValue(1234567);
    escribir('1.2394.567', '9', 'insertText', 5);
    expect(input.value).toBe('12.394.567');
    expect(fixture.componentInstance.importe.value).toBe(12394567);
    expect(input.selectionStart).toBe(5);
  });

  it('retroceso y suprimir junto a un punto eliminan dígitos sin atascar el cursor', () => {
    const control = fixture.componentInstance.importe;
    control.setValue(1234); input.setSelectionRange(2, 2);
    const retroceso = new InputEvent('beforeinput', { inputType: 'deleteContentBackward', cancelable: true });
    input.dispatchEvent(retroceso);
    expect(retroceso.defaultPrevented).toBeTrue();
    expect(input.value).toBe('234'); expect(control.value).toBe(234);
    control.setValue(1234); input.setSelectionRange(1, 1);
    input.dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteContentForward', cancelable: true }));
    expect(input.value).toBe('134'); expect(control.value).toBe(134);
    escribir('1.23', null, 'deleteContentBackward');
    expect(input.value).toBe('123'); expect(control.value).toBe(123);
  });

  it('permite borrar, marcar como requerido y conservar las validaciones de negativos', () => {
    escribir('-1234,5');
    expect(fixture.componentInstance.importe.value).toBe(-1234.5);
    expect(fixture.componentInstance.importe.hasError('min')).toBeTrue();
    escribir(''); expect(fixture.componentInstance.importe.value).toBeNull();
    expect(fixture.componentInstance.importe.hasError('required')).toBeTrue();
  });

  it('no redondea valores pequeños o expresados con exponentes', () => {
    fixture.componentInstance.importe.setValue(1e-7);
    expect(input.value).toBe('0,0000001');
    expect(fixture.componentInstance.importe.value).toBe(1e-7);
    fixture.componentInstance.importe.setValue(1e21);
    expect(input.value).toBe('1.000.000.000.000.000.000.000');
    pegar('1e3'); expect(fixture.componentInstance.importe.value).toBe(1000);
  });

  it('preserva los documentos como texto, incluidos ceros iniciales y pasaportes', () => {
    const documento: HTMLInputElement = fixture.nativeElement.querySelector('#documento');
    fixture.componentInstance.documento.setValue('0012345678');
    expect(documento.value).toBe('0.012.345.678');
    expect(fixture.componentInstance.documento.value).toBe('0012345678');
    pegar('1.097.607.056', documento);
    expect(documento.value).toBe('1.097.607.056');
    expect(fixture.componentInstance.documento.value).toBe('1097607056');
    pegar('AB0012345', documento);
    expect(documento.value).toBe('AB0012345');
    expect(fixture.componentInstance.documento.value).toBe('AB0012345');
  });

  it('respeta controles deshabilitados y no altera el importe al pegar texto inválido', () => {
    fixture.componentInstance.importe.setValue(1000);
    pegar('esto no es un monto'); expect(fixture.componentInstance.importe.value).toBe(1000);
    fixture.componentInstance.importe.disable(); expect(input.disabled).toBeTrue();
    fixture.componentInstance.importe.enable(); expect(input.disabled).toBeFalse();
  });

  it('espera a que termine la composición del teclado antes de actualizar el formulario', () => {
    input.dispatchEvent(new CompositionEvent('compositionstart'));
    escribir('1234'); expect(fixture.componentInstance.importe.value).toBeNull();
    input.dispatchEvent(new CompositionEvent('compositionend'));
    expect(input.value).toBe('1.234'); expect(fixture.componentInstance.importe.value).toBe(1234);
  });
});
