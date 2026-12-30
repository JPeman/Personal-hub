# Personal Hub · 0.1.0

Aplicación iOS/Android con Expo y TypeScript. Dashboard, tareas, gastos mensuales y borradores de workflows. Datos guardados localmente con AsyncStorage. No incluye sincronización, ejecución real de workflows, IA ni conexión bancaria.

## Ejecutar en desarrollo
```sh
npm ci
npx expo start
```

## Enlazar EAS por primera vez (solo una vez)
1. Inicia sesión en Expo mediante una sesión autorizada: `npx eas-cli@latest login`.
2. Elige un identificador iOS único en app.json (com.personalhub.mobile es un marcador provisional).
3. Ejecuta `npx eas-cli@latest init` y `npx eas-cli@latest update:configure`. Conserva runtimeVersion y los channels en eas.json; confirma que app.json contiene extra.eas.projectId y updates.url. Guarda estos cambios en GitHub.
4. Registra el iPhone con `npx eas-cli@latest device:create` siguiendo la autorización de Apple Developer y abre el enlace de registro en el teléfono.
5. Ejecuta `npx eas-cli@latest build --platform ios --profile preview`. EAS compila y firma el binario, con el dispositivo en el perfil ad hoc. Instala desde el enlace del build.
6. Crea un token de Expo en sus ajustes de cuenta y guárdalo directamente como secreto de Actions `EXPO_TOKEN` de este repositorio. Nunca lo pongas en archivos ni en el chat.

Una vez enlazado el proyecto, instalado el binario y configurado el secreto, los cambios compatibles en main activan la workflow de GitHub que comprueba TypeScript, exporta iOS y publica la actualización en el channel preview. La app debe comprobar y aplicar esa actualización; no es una sincronización instantánea en pantalla. Los cambios nativos o incompatibles requieren aumentar la versión/runtime y compilar un binario nuevo. La distribución interna requiere comprobar vigencia de la firma y dispositivo. No se publica en la App Store automáticamente.

## Próxima fase
Backend autenticado para sincronizar, almacenar datos sensibles de forma adecuada y ejecutar workflows reales. No guardar claves de proveedores de IA en el cliente.
