import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { routes } from '../../app.routes';
import { environment } from '../../core/enviroment';
import { PagosCrearComponent } from './pagos-crear/pagos-crear.component';
import { PagosCrearMaquinaComponent } from './pagos-crear-maquina/pagos-crear.component';

const cliente = { idCliente: 3, nombres: 'Ana', apellidos: 'Perez', numeroDocumento: '10001', telefono: '3001234567' };
const base = {
  cliente, idCliente: 3, montoPrestamo: 1000000, tasaInteres: 5, estadoPrestamo: 'ACTIVO',
  capitalPagado: 100000, interesPagado: 25000, capitalPendiente: 900000, interesPendiente: 50000, interesTotal: 75000,
  fechaPrestamo: '2026-12-20T10:00:00', fechaVencimiento: '2027-03-20T10:00:00'
};
const vehiculo = { ...base, idPrestamo: 7, vehiculo: { marca: 'YAMAHA', linea: 'FZ', placa: 'ABC123', tipoVehiculo: 'MOTOCICLETA', fechaMatricula: '2020-01-01' } };
const maquina = { ...base, idPrestamoMaquina: 99, tipoMaquina: 'MOTOSIERRA', marcaMaquina: 'STIHL' };
const casos = [
  { nombre: 'vehículos', prestamo: vehiculo, id: 7, detallePrestamo: '/prestamos/ver/7', consultaPrestamo: '/prestamos/7',
    formulario: '/pagos/nuevo', componente: PagosCrearComponent, campoId: 'idPrestamo', post: '/pagos', idPago: 41,
    detallePago: '/pagos/ver/41', consultaPago: '/pagos/41', relacion: 'prestamo', respuesta: { idPago: 41, prestamo: vehiculo } },
  { nombre: 'máquinas', prestamo: maquina, id: 99, detallePrestamo: '/prestamos/maquina/ver/99', consultaPrestamo: '/prestamos/maquina/99',
    formulario: '/pagos/new', componente: PagosCrearMaquinaComponent, campoId: 'idPrestamoMaquina', post: '/pagos-maquinas', idPago: 187,
    detallePago: '/pagos/maquina/ver/187', consultaPago: '/pagos-maquinas/187', relacion: 'prestamoMaquina', respuesta: { idPagoMaquina: 187, prestamoMaquina: maquina } }
];

describe('Préstamo → registrar pago → detalle del pago', () => {
  let http: HttpTestingController;
  const api = environment.apiUrl;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)] });
    const translate = TestBed.inject(TranslateService);
    translate.setDefaultLang('es'); translate.use('es');
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  for (const caso of casos) {
    it(`${caso.nombre}: Agregar pago precarga el préstamo y guardar abre el pago creado sin imprimir`, async () => {
      const imprimir = spyOn(window, 'open');
      const harness = await RouterTestingHarness.create(caso.detallePrestamo);
      http.expectOne(`${api}${caso.consultaPrestamo}`).flush(caso.prestamo);
      harness.detectChanges();
      const enlace = harness.routeNativeElement!.querySelector('[data-testid="agregar-pago"]') as HTMLAnchorElement;
      expect(enlace.getAttribute('href')).toBe(`${caso.formulario}?prestamoId=${caso.id}`);
      const component = await harness.navigateByUrl<PagosCrearComponent | PagosCrearMaquinaComponent>(enlace.getAttribute('href')!, caso.componente);
      expect(component.cargandoPrestamo).toBeTrue();
      http.expectNone(request => request.method === 'POST');
      http.expectOne(`${api}${caso.consultaPrestamo}`).flush(caso.prestamo);
      harness.detectChanges();
      expect(component.cargandoPrestamo).toBeFalse();
      expect(component.pagoForm.get(caso.campoId)!.value).toBe(caso.id);
      expect(component.pagoForm.get('busquedaPrestamo')!.value).toBe('Ana Perez');
      expect(component.prestamoSeleccionado!.totalPagado).toBe(125000);
      expect(component.prestamoSeleccionado!.totalPendiente).toBe(950000);
      expect(harness.routeNativeElement!.textContent).toContain('10001');
      expect(harness.routeNativeElement!.textContent).toContain(`#${caso.id}`);
      component.pagoForm.patchValue({ tipoPago: 'CAPITAL', observaciones: 'Abono de ejemplo' });
      const importe: HTMLInputElement = harness.routeNativeElement!.querySelector('[formControlName="montoPagado"]')!;
      importe.value = '10000';
      importe.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '10000' }));
      expect(importe.value).toBe('10.000');
      component.onSubmit();
      const guardar = http.expectOne(`${api}${caso.post}`);
      expect(guardar.request.method).toBe('POST');
      expect(guardar.request.body[caso.relacion][caso.campoId]).toBe(caso.id);
      expect(guardar.request.body.montoPagado).toBe(10000);
      const pago = { ...caso.respuesta, montoPagado: 10000, tipoPago: 'CAPITAL', metodoPago: 'EFECTIVO',
        fechaPago: '2026-12-26T14:00:00', observaciones: 'Abono de ejemplo' };
      guardar.flush(pago);
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(TestBed.inject(Router).url).toBe(caso.detallePago);
      http.expectOne(`${api}${caso.consultaPago}`).flush(pago);
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('h2')!.textContent).toContain(`#${caso.idPago}`);
      expect(harness.routeNativeElement!.querySelector('[data-testid="generar-comprobante"]')).toBeTruthy();
      expect(imprimir).not.toHaveBeenCalled();
      http.expectNone(request => request.url.includes('/reportes/'));
      http.expectNone(`${api}${caso.consultaPrestamo}`);
    });

    it(`${caso.nombre}: un enlace directo o recarga restaura el contexto desde la API`, async () => {
      const harness = await RouterTestingHarness.create(`${caso.formulario}?prestamoId=${caso.id}`);
      http.expectOne(`${api}${caso.consultaPrestamo}`).flush(caso.prestamo);
      harness.detectChanges();
      const input = harness.routeNativeElement!.querySelector('[formControlName="busquedaPrestamo"]') as HTMLInputElement;
      expect(input.value).toBe('Ana Perez');
      expect(input.readOnly).toBeFalse();
      http.expectNone(request => request.url.endsWith('/pagina'));
    });

    it(`${caso.nombre}: un préstamo inexistente deja el formulario sin una selección inválida`, async () => {
      const harness = await RouterTestingHarness.create(`${caso.formulario}?prestamoId=${caso.id}`);
      http.expectOne(`${api}${caso.consultaPrestamo}`).flush({}, { status: 404, statusText: 'Not Found' });
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('[role="alert"]')!.textContent).toContain('PAYMENT_CONTEXT.NOT_FOUND');
      const submit = harness.routeNativeElement!.querySelector('[type="submit"]') as HTMLButtonElement;
      expect(submit.disabled).toBeTrue();
      const input = harness.routeNativeElement!.querySelector('[formControlName="busquedaPrestamo"]') as HTMLInputElement;
      expect(input.readOnly).toBeFalse();
      http.expectNone(request => request.method === 'POST');
    });

    it(`${caso.nombre}: valida el identificador del contexto antes de consultar`, async () => {
      const harness = await RouterTestingHarness.create(`${caso.formulario}?prestamoId=no-valido`);
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('[role="alert"]')!.textContent).toContain('PAYMENT_CONTEXT.INVALID_ID');
      http.expectNone(request => request.url.startsWith(api));
    });

    it(`${caso.nombre}: mantiene la búsqueda manual al abrir pagos sin un préstamo de origen`, async () => {
      const harness = await RouterTestingHarness.create(caso.formulario);
      harness.detectChanges();
      const input = harness.routeNativeElement!.querySelector('[formControlName="busquedaPrestamo"]') as HTMLInputElement;
      expect(input.value).toBe(''); expect(input.readOnly).toBeFalse();
      expect(harness.routeNativeElement!.querySelector('[role="alert"]')).toBeNull();
      http.expectNone(request => request.url.startsWith(api));
    });

    it(`${caso.nombre}: conserva las validaciones de capital e intereses antes de enviar`, async () => {
      const harness = await RouterTestingHarness.create();
      const component = await harness.navigateByUrl<PagosCrearComponent | PagosCrearMaquinaComponent>(`${caso.formulario}?prestamoId=${caso.id}`, caso.componente);
      http.expectOne(`${api}${caso.consultaPrestamo}`).flush(caso.prestamo);
      for (const [tipoPago, montoPagado] of [['CAPITAL', 900001], ['INTERES', 50001]]) {
        component.pagoForm.patchValue({ tipoPago, montoPagado });
        component.onSubmit();
        expect(component.loading).toBeFalse();
        expect(component.error).toBeTruthy();
        http.expectNone(request => request.method === 'POST');
      }
    });

    it(`${caso.nombre}: un error al guardar mantiene el préstamo y los campos para reintentar`, async () => {
      const harness = await RouterTestingHarness.create();
      const component = await harness.navigateByUrl<PagosCrearComponent | PagosCrearMaquinaComponent>(`${caso.formulario}?prestamoId=${caso.id}`, caso.componente);
      http.expectOne(`${api}${caso.consultaPrestamo}`).flush(caso.prestamo);
      component.pagoForm.patchValue({ montoPagado: 10000, tipoPago: 'CAPITAL' });
      component.onSubmit(); component.onSubmit();
      http.expectOne(`${api}${caso.post}`).flush('No disponible', { status: 500, statusText: 'Error' });
      expect(component.loading).toBeFalse();
      expect(component.pagoForm.get(caso.campoId)!.value).toBe(caso.id);
      expect(component.pagoForm.get('montoPagado')!.value).toBe(10000);
      expect(TestBed.inject(Router).url).toBe(`${caso.formulario}?prestamoId=${caso.id}`);
      http.expectNone(request => request.url.includes('/reportes/'));
    });
  }

  it('cancela una precarga pendiente cuando cambia el préstamo de origen', async () => {
    const harness = await RouterTestingHarness.create('/pagos/nuevo?prestamoId=7');
    const anterior = http.expectOne(`${api}/prestamos/7`);
    const component = await harness.navigateByUrl('/pagos/nuevo?prestamoId=8', PagosCrearComponent);
    expect(anterior.cancelled).toBeTrue();
    http.expectOne(`${api}/prestamos/8`).flush({ ...vehiculo, idPrestamo: 8 });
    expect(component.pagoForm.get('idPrestamo')!.value).toBe(8);
    expect(component.cargandoPrestamo).toBeFalse();
  });
});
