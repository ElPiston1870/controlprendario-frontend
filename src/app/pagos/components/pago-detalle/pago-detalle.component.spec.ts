import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { routes } from '../../../app.routes';
import { environment } from '../../../core/enviroment';
import { PagosListaComponent } from '../pagos-lista/pagos-lista.component';
import { PagoDetalleComponent } from './pago-detalle.component';

const cliente = { idCliente: 3, nombres: 'Ana', apellidos: 'Perez', numeroDocumento: '10001', telefono: '3001234567' };
const pagoVehiculo = {
  idPago: 41, fechaPago: '2026-12-20T15:35:12', montoPagado: 50000, tipoPago: 'INTERES', metodoPago: 'EFECTIVO',
  observaciones: 'Recibido en caja.\nReferencia 12345',
  prestamo: { idPrestamo: 7, cliente, montoPrestamo: 1000000, estadoPrestamo: 'ACTIVO', vehiculo: { marca: 'YAMAHA', linea: 'FZ', placa: 'ABC123' } }
};
const pagoMaquina = {
  idPagoMaquina: 41, fechaPago: '2026-12-21T09:15:00', montoPagado: 25000, tipoPago: 'CAPITAL', metodoPago: 'TRANSFERENCIA', observaciones: null,
  prestamoMaquina: { idPrestamoMaquina: 99, cliente, montoPrestamo: 500000, estadoPrestamo: 'PENDIENTE', tipoMaquina: 'MOTOSIERRA', marcaMaquina: 'STIHL' }
};
function pagina(content: unknown[]) {
  return { content, number: 0, size: 5, totalElements: content.length, totalPages: 1, first: true, last: true };
}

describe('Detalle de pagos y navegación desde la tabla', () => {
  let http: HttpTestingController;
  const url = environment.apiUrl;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)]
    });
    const translate = TestBed.inject(TranslateService);
    translate.setDefaultLang('es');
    translate.use('es');
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('abre un pago de vehículo por su ID y muestra su información y el enlace al préstamo', async () => {
    const harness = await RouterTestingHarness.create('/pagos/ver/41');
    expect(harness.routeNativeElement!.querySelector('[role="status"]')).toBeTruthy();
    http.expectOne(`${url}/pagos/41`).flush(pagoVehiculo);
    harness.detectChanges();
    const element = harness.routeNativeElement!;
    expect(element.querySelector('h2')!.textContent).toContain('#41');
    expect(element.textContent).toContain('Ana Perez');
    expect(element.textContent).toContain('10001');
    expect(element.textContent).toContain('FZ');
    expect(element.querySelector('.importe')!.textContent).toContain('50.000');
    expect(element.querySelector('.observaciones')!.textContent).toContain('Referencia 12345');
    expect(element.querySelector('[data-testid="ver-prestamo"]')!.getAttribute('href')).toBe('/prestamos/ver/7');
    expect(element.textContent).toContain('15:35:12');
    expect(element.querySelector('[data-testid="generar-comprobante"]')).toBeTruthy();
  });

  it('distingue un pago de máquina con el mismo ID y permite volver a su tabla', async () => {
    const harness = await RouterTestingHarness.create('/pagos/maquina/ver/41');
    http.expectOne(`${url}/pagos-maquinas/41`).flush(pagoMaquina);
    harness.detectChanges();
    const element = harness.routeNativeElement!;
    expect(element.querySelector('h2')!.textContent).toContain('#41');
    expect(element.textContent).toContain('MOTOSIERRA');
    expect(element.textContent).toContain('STIHL');
    expect(element.querySelector('.observaciones')!.textContent).toContain('PAYMENT_DETAIL.NO_NOTES');
    expect(element.querySelector('[data-testid="ver-prestamo"]')!.getAttribute('href')).toBe('/prestamos/maquina/ver/99');
    expect(element.querySelector('main a')!.getAttribute('href')).toBe('/pagos?tipo=maquinas');
    http.expectNone(`${url}/pagos/41`);
    expect(element.querySelector('[data-testid="generar-comprobante"]')).toBeTruthy();
  });

  it('muestra un error claro para un pago inexistente', async () => {
    const harness = await RouterTestingHarness.create('/pagos/ver/999');
    http.expectOne(`${url}/pagos/999`).flush({}, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('[role="alert"]')!.textContent).toContain('PAYMENT_DETAIL.NOT_FOUND');
    expect(harness.routeNativeElement!.querySelector('[data-testid="ver-prestamo"]')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('[data-testid="generar-comprobante"]')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('[role="alert"] button')).toBeNull();
  });

  it('permite reintentar después de un error de red sin salir de la vista', async () => {
    const harness = await RouterTestingHarness.create('/pagos/ver/41');
    http.expectOne(`${url}/pagos/41`).flush({}, { status: 500, statusText: 'Error' });
    harness.detectChanges();
    (harness.routeNativeElement!.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    http.expectOne(`${url}/pagos/41`).flush(pagoVehiculo);
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('[role="alert"]')).toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('Referencia 12345');
  });

  it('rechaza identificadores inválidos sin consultar la API', async () => {
    const harness = await RouterTestingHarness.create('/pagos/ver/no-valido');
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('[role="alert"]')!.textContent).toContain('PAYMENT_DETAIL.INVALID_ID');
    http.expectNone(request => request.url.startsWith(url));
  });

  it('cancela el pago anterior al cambiar el identificador de la ruta', async () => {
    const harness = await RouterTestingHarness.create('/pagos/ver/41');
    const anterior = http.expectOne(`${url}/pagos/41`);
    await harness.navigateByUrl('/pagos/ver/42', PagoDetalleComponent);
    expect(anterior.cancelled).toBeTrue();
    http.expectOne(`${url}/pagos/42`).flush({ ...pagoVehiculo, idPago: 42 });
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('h2')!.textContent).toContain('#42');
  });

  it('la tabla enlaza el ojo al pago y el otro botón al préstamo, en ambos tipos', fakeAsync(() => {
    const fixture = TestBed.createComponent(PagosListaComponent);
    fixture.detectChanges();
    tick();
    http.expectOne(request => request.url === `${url}/pagos/pagina`).flush(pagina([pagoVehiculo]));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="ver-pago"]').getAttribute('href')).toBe('/pagos/ver/41');
    expect(fixture.nativeElement.querySelector('[data-testid="ver-prestamo"]').getAttribute('href')).toBe('/prestamos/ver/7');
    fixture.componentInstance.selectTable = 'maquinas';
    fixture.componentInstance.onTableChange();
    tick();
    http.expectOne(request => request.url === `${url}/pagos/maquina/pagina`).flush(pagina([pagoMaquina]));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="ver-pago"]').getAttribute('href')).toBe('/pagos/maquina/ver/41');
    expect(fixture.nativeElement.querySelector('[data-testid="ver-prestamo"]').getAttribute('href')).toBe('/prestamos/maquina/ver/99');
  }));

  it('volver desde un pago de máquina carga la tabla de máquinas', async () => {
    const harness = await RouterTestingHarness.create('/pagos?tipo=maquinas');
    await harness.fixture.whenStable();
    http.expectOne(request => request.url === `${url}/pagos/maquina/pagina`).flush(pagina([pagoMaquina]));
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('[data-testid="ver-pago"]')!.getAttribute('href')).toBe('/pagos/maquina/ver/41');
    http.expectNone(request => request.url === `${url}/pagos/pagina`);
  });
});
