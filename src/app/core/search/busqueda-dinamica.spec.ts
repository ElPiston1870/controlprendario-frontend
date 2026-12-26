import { fakeAsync, tick } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { busquedaDinamica, EstadoBusqueda } from './busqueda-dinamica';

describe('busquedaDinamica', () => {
  it('espera al escribir, cancela la consulta anterior y limpia inmediatamente', fakeAsync(() => {
    const texto = new Subject<string>();
    const primera = new Subject<string[]>();
    const segunda = new Subject<string[]>();
    const consultar = jasmine.createSpy().and.returnValues(primera, segunda);
    let estado!: EstadoBusqueda<string>;
    const subscription = busquedaDinamica<string>(texto, consultar).subscribe(valor => estado = valor);
    texto.next('  ana  ');
    expect(estado.buscando).toBeTrue();
    tick(299);
    expect(consultar).not.toHaveBeenCalled();
    tick(1);
    expect(consultar).toHaveBeenCalledWith('ana');
    texto.next('luis');
    primera.next(['resultado antiguo']);
    expect(estado.resultados).toEqual([]);
    tick(300);
    segunda.next(['Luis']);
    expect(estado.resultados).toEqual(['Luis']);
    texto.next('');
    expect(estado.resultados).toEqual([]);
    expect(estado.buscando).toBeFalse();
    subscription.unsubscribe();
  }));

  it('permite continuar buscando después de un error de red', fakeAsync(() => {
    const texto = new Subject<string>();
    const primera = new Subject<string[]>();
    const segunda = new Subject<string[]>();
    const consultar = jasmine.createSpy().and.returnValues(primera, segunda);
    let estado!: EstadoBusqueda<string>;
    const subscription = busquedaDinamica<string>(texto, consultar).subscribe(valor => estado = valor);
    texto.next('ana'); tick(300);
    primera.error(new Error('Sin red'));
    expect(estado.error).toBeTrue();
    texto.next('luis'); tick(300);
    segunda.next(['Luis']);
    expect(estado.error).toBeFalse();
    expect(estado.resultados).toEqual(['Luis']);
    subscription.unsubscribe();
  }));

  it('no consulta con texto vacío o insuficiente', fakeAsync(() => {
    const texto = new Subject<string>();
    const consultar = jasmine.createSpy();
    const subscription = busquedaDinamica<string>(texto, consultar).subscribe();
    texto.next('  '); texto.next('a'); tick(1000);
    expect(consultar).not.toHaveBeenCalled();
    subscription.unsubscribe();
  }));
});
