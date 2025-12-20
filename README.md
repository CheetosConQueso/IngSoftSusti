# Proyecto ChapaTuChamba

Este es un proyecto desarrollado con React (Vite) y Cloud Functions para Firebase.

## Requisitos Previos

Tener instalado Node.js 20 en tu sistema.

- **Node.js v20.x**: Puedes descargarlo desde el [sitio web oficial de Node.js](https://nodejs.org/). Se recomienda usar la versión LTS más reciente que sea compatible.

Para verificar la instalación, abre una terminal y ejecuta:
```bash
node -v
npm -v
```

## Instalación

Una vez que se tenga los requisitos previos, sigue estos pasos:

1.  **Descarga el código fuente** en local.

2.  **Abre una terminal** en la carpeta raíz del proyecto.

3.  **Instala todas las dependencias** del frontend y del backend con un único comando. Este proceso puede tardar unos minutos.

    ```bash
    npm install
    ```

## Uso

Para trabajar en el proyecto, necesitarás ejecutar el servidor de desarrollo del frontend y el emulador de las funciones del backend simultáneamente. Se recomienda abrir dos terminales separadas en la raíz del proyecto.

### Terminal 1: Ejecutar el Frontend

Este comando iniciará el servidor de desarrollo de Vite y abrirá la aplicación en tu navegador.

```bash
npm run dev
```
Abrir el enlace que se proporciona al ejecutar el comando.

### Terminal 2: Ejecutar el Backend (Cloud Functions)

Este comando compilará las funciones de TypeScript y las ejecutará localmente usando el Emulador de Firebase.

```bash
npm run serve:functions
```
Ya que es una emulación, no se mostrará conexión real con el entorno de Google Cloud y Firebase, dado que  se necesitan permisos adicionales más intrincados de otorgar y coordinar.
Todo el funcionamiento real con las conexiones habilitadas se mostró en la exposición.