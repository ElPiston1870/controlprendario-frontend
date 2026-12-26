# Prototipo de escritorio para Windows

Este prototipo empaqueta la interfaz Angular existente como una aplicación Tauri 2. El backend sigue siendo Spring Boot y se ejecuta como servicio separado en `http://localhost:8080`.

## Requisitos para compilar

- Windows 10 versión 1803 o posterior; WebView2 forma parte de esas versiones de Windows.
- Rust estable con el destino `x86_64-pc-windows-msvc`.
- Microsoft C++ Build Tools (carga de trabajo Desktop development with C++).
- Node.js y npm compatibles con el frontend.
- Backend de Control Prendario en ejecución en el equipo.

## Ejecutar el prototipo

Desde la raíz de `controlprendario-frontend`:

```powershell
npm install
npm run desktop:dev
```

Tauri iniciará Angular en modo desarrollo y abrirá una ventana nativa. La ventana usa 1440 × 960 como tamaño inicial y permite reducirla hasta 980 × 700.

## Crear el instalador NSIS

```powershell
npm run desktop:build
```

La compilación construye Angular y genera el instalador Windows en `src-tauri/target/release/bundle/nsis/`.

El instalador empaqueta la interfaz, pero no el servicio Java ni la base de datos. La API debe estar activa en el mismo equipo en el puerto 8080. Para la primera prueba física, hay que conectar una ticketera Windows y comprobar la apertura e impresión del PDF de comprobante desde la ventana Tauri.

Tauri utiliza un WebView del sistema, así que WebView2 debe estar disponible. En Windows 10 desde 1803 viene incluido; la configuración del instalador NSIS usa el bootstrapper de WebView2 si hiciera falta.
