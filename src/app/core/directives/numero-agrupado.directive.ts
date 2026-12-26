import { Directive, ElementRef, forwardRef, HostListener, inject, Input, Renderer2 } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

type ModoNumero = 'numero' | 'identificador';

/** Separa la representación visual del número que recibe el formulario y la API. */
@Directive({
  selector: 'input[appNumeroAgrupado]',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => NumeroAgrupadoDirective), multi: true }]
})
export class NumeroAgrupadoDirective implements ControlValueAccessor {
  @Input('appNumeroAgrupado') modo: ModoNumero | '' = 'numero';
  private readonly elemento = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  private componiendo = false;
  private cambiar: (valor: number | string | null) => void = () => {};
  private tocar: () => void = () => {};

  writeValue(valor: number | string | null | undefined): void {
    let texto = '';
    if (valor !== null && valor !== undefined && valor !== '') {
      if (this.modo === 'identificador') texto = String(valor);
      else if (Number.isFinite(Number(valor))) texto = decimalPlano(Number(valor)).replace('.', ',');
    }
    this.escribir(agrupar(this.limpiar(texto)));
  }

  registerOnChange(fn: (valor: number | string | null) => void): void { this.cambiar = fn; }
  registerOnTouched(fn: () => void): void { this.tocar = fn; }
  setDisabledState(disabled: boolean): void { this.renderer.setProperty(this.input, 'disabled', disabled); }

  @HostListener('input', ['$event'])
  alEscribir(event: InputEvent): void {
    if (this.componiendo || event.isComposing) return;
    let texto = this.input.value;
    let cursor = this.input.selectionStart ?? texto.length;
    if (this.modo !== 'identificador' && event.data && event.data.length > 1 && texto === event.data) {
      texto = normalizarPegado(texto);
      cursor = texto.length;
    }
    // El punto del teclado decimal conserva su significado al escribir; los miles se insertan solos.
    if (this.modo !== 'identificador' && event.data === '.' && event.inputType === 'insertText' && !texto.includes(',')) {
      const indice = cursor - 1;
      if (texto[indice] === '.') texto = texto.slice(0, indice) + ',' + texto.slice(indice + 1);
    }
    this.actualizar(texto, cursor);
  }

  @HostListener('paste', ['$event'])
  alPegar(event: ClipboardEvent): void {
    if (this.input.disabled || this.input.readOnly || !event.clipboardData) return;
    event.preventDefault();
    let pegado = event.clipboardData.getData('text');
    if (this.modo !== 'identificador') {
      pegado = normalizarPegado(pegado);
      if (!/^-?\d*(,\d*)?$/.test(pegado)) return;
    }
    const desde = this.input.selectionStart ?? this.input.value.length;
    const hasta = this.input.selectionEnd ?? desde;
    this.actualizar(this.input.value.slice(0, desde) + pegado + this.input.value.slice(hasta), desde + pegado.length);
  }

  @HostListener('beforeinput', ['$event'])
  antesDeBorrar(event: InputEvent): void {
    if (this.componiendo || this.input.disabled || this.input.readOnly) return;
    const desde = this.input.selectionStart;
    if (desde === null || desde !== this.input.selectionEnd) return;
    const texto = this.input.value;
    if (this.modo === 'identificador' && /[^\d.]/.test(texto)) return;
    // Borrar junto a un separador elimina el dígito vecino, evitando un cursor atascado en el punto.
    if (event.inputType === 'deleteContentBackward' && desde > 1 && texto[desde - 1] === '.') {
      event.preventDefault();
      this.actualizar(texto.slice(0, desde - 2) + texto.slice(desde), desde - 2);
    } else if (event.inputType === 'deleteContentForward' && texto[desde] === '.' && desde + 1 < texto.length) {
      event.preventDefault();
      this.actualizar(texto.slice(0, desde) + texto.slice(desde + 2), desde);
    }
  }

  @HostListener('compositionstart') iniciarComposicion(): void { this.componiendo = true; }
  @HostListener('compositionend') terminarComposicion(): void {
    this.componiendo = false;
    this.actualizar(this.input.value, this.input.selectionStart ?? this.input.value.length);
  }

  @HostListener('blur') alSalir(): void {
    if (this.input.value.endsWith(',')) this.escribir(this.input.value.slice(0, -1));
    if (this.input.value === '-') this.escribir('');
    this.tocar();
  }

  private get input(): HTMLInputElement { return this.elemento.nativeElement; }
  private escribir(texto: string): void { this.renderer.setProperty(this.input, 'value', texto); }

  private limpiar(texto: string): string {
    if (this.modo === 'identificador') {
      // Los pasaportes alfanuméricos se conservan literalmente; los documentos numéricos mantienen sus ceros.
      return /^[\d.\s]*$/.test(texto) ? texto.replace(/[.\s]/g, '') : texto;
    }
    const negativo = texto.trimStart().startsWith('-');
    const sinGrupos = texto.replace(/[^\d,]/g, '');
    const [entero, ...fracciones] = sinGrupos.split(',');
    const digitos = entero.replace(/^0+(?=\d)/, '');
    return (negativo ? '-' : '') + (fracciones.length && !digitos ? '0' : digitos)
      + (fracciones.length ? ',' + fracciones.join('') : '');
  }

  private actualizar(texto: string, cursor: number): void {
    const limpio = this.limpiar(texto);
    const prefijo = this.limpiar(texto.slice(0, cursor));
    const visual = agrupar(limpio);
    this.escribir(visual);
    const posicion = cursor === texto.length ? visual.length : /^-?\d*(,\d*)?$/.test(limpio)
      ? posicionVisual(visual, prefijo.length) : Math.min(cursor, visual.length);
    this.input.setSelectionRange(posicion, posicion);
    if (this.modo === 'identificador') this.cambiar(limpio);
    else {
      const numero = limpio && limpio !== '-' ? Number(limpio.replace(',', '.')) : null;
      this.cambiar(numero === null || Number.isFinite(numero) ? numero : null);
    }
  }
}

function agrupar(texto: string): string {
  if (!/^-?\d*(,\d*)?$/.test(texto)) return texto;
  const [entero, fraccion] = texto.split(',');
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fraccion === undefined ? '' : ',' + fraccion);
}

function posicionVisual(texto: string, indice: number): number {
  if (indice <= 0) return 0;
  let significativos = 0;
  for (let i = 0; i < texto.length; i++) {
    if (texto[i] !== '.' && ++significativos === indice) return i + 1;
  }
  return texto.length;
}

function normalizarPegado(texto: string): string {
  let numero = texto.trim().replace(/COP/gi, '').replace(/[$\s\u00a0]/g, '');
  if (/^-?\d+(\.\d+)?[eE][+-]?\d+$/.test(numero) && Number.isFinite(Number(numero))) {
    return decimalPlano(Number(numero)).replace('.', ',');
  }
  if (numero.includes('.') && numero.includes(',')) {
    numero = numero.lastIndexOf(',') > numero.lastIndexOf('.')
      ? numero.replace(/\./g, '') : numero.replace(/,/g, '').replace('.', ',');
  } else if (numero.includes('.')) {
    numero = /^-?\d{1,3}(\.\d{3})+$/.test(numero) ? numero.replace(/\./g, '') : numero.replace('.', ',');
  } else if (/^-?\d{1,3}(,\d{3}){2,}$/.test(numero)) {
    numero = numero.replace(/,/g, '');
  }
  return numero;
}

/** Expande exponentes sin redondear los decimales del valor numérico original. */
function decimalPlano(valor: number): string {
  const texto = String(valor);
  if (!/[eE]/.test(texto)) return texto;
  const negativo = valor < 0;
  const [mantisa, exponente] = texto.replace(/^-/, '').split(/[eE]/);
  const [entero, fraccion = ''] = mantisa.split('.');
  const digitos = entero + fraccion;
  const posicion = entero.length + Number(exponente);
  const plano = posicion <= 0 ? '0.' + '0'.repeat(-posicion) + digitos
    : posicion >= digitos.length ? digitos + '0'.repeat(posicion - digitos.length)
    : digitos.slice(0, posicion) + '.' + digitos.slice(posicion);
  return (negativo ? '-' : '') + plano;
}
