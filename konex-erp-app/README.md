# KoneX Drone · ERP y facturación

ERP con dos actividades bajo el mismo NIF y cuatro series de facturación, las
mismas que ya usas:

| Serie | Uso | Formato | IRPF |
|---|---|---|---|
| `T` | Talleres de drones | `T-007` | −15 % |
| `S` | Streaming y operador de dron | `S-002` | −15 % |
| `B` | Mercancía mayorista | `B-2026-004` | no |
| `FR` | Rectificativas | `FR-002-2026` | según origen |

Incluye motor de IVA por localización (nacional, Canarias/Ceuta/Melilla,
intracomunitario de bienes y de servicios, exportación), retención de IRPF al
15/7/0 %, códigos DIR3 para FACe, modelo 303, modelo 130 acumulado y modelo 349
separado por clave E y S.

Las siete facturas de servicios de 2026 (T-001 a T-006 y S-001) vienen cargadas
y cuadran al céntimo con los PDF originales.

---

## Ejecutar en local

Necesitas Node 18 o superior.

```bash
npm install
npm run dev
```

Se abre en <http://localhost:5173>. Todo funciona salvo la sincronización con
Shopify, que necesita la función serverless (ver abajo).

### Con la sincronización de Shopify activa

La llamada a la API de Anthropic pasa por `/api/anthropic`, que en local levanta
la CLI de Vercel:

```bash
npm i -g vercel
cp .env.example .env.local     # y pon tu ANTHROPIC_API_KEY dentro
vercel dev
```

`vercel dev` sirve el frontend y las funciones a la vez en
<http://localhost:3000>. Si prefieres seguir con `npm run dev` en el 5173, el
proxy de `vite.config.js` ya reenvía `/api` al 3000, así que puedes tener los dos
levantados.

---

## Desplegar en Vercel

Vercel detecta Vite solo. No hace falta tocar la configuración de build.

**Desde el navegador**

1. Sube el proyecto a un repositorio de GitHub.
2. En Vercel → *Add New* → *Project* → importa el repo.
3. Framework Preset: **Vite** (lo detecta solo). Build `npm run build`, output `dist`.
4. *Settings* → *Environment Variables* → añade `ANTHROPIC_API_KEY` con tu clave.
5. Deploy.

**Desde la terminal**

```bash
npm i -g vercel
vercel login
vercel                                    # despliegue de prueba
vercel env add ANTHROPIC_API_KEY          # pega la clave cuando la pida
vercel --prod                             # a producción
```

### Alternativas

Netlify y Cloudflare Pages sirven igual, pero la carpeta `api/` usa el formato de
funciones de Vercel y habría que reescribirla (`netlify/functions/` o
`functions/` de Cloudflare). Si no vas a usar la sincronización con Shopify,
cualquier hosting estático vale: sube la carpeta `dist` y listo.

---

## Sobre la clave de API

**Nunca pongas `ANTHROPIC_API_KEY` con el prefijo `VITE_`.** Todo lo que empieza
por `VITE_` acaba dentro del JavaScript que descarga el navegador, y ahí la clave
es pública para cualquiera que abra las herramientas de desarrollo. Por eso
existe `api/anthropic.js`: la clave se queda en el servidor y el navegador solo
habla con tu propio dominio.

---

## Dónde se guardan los datos

En `localStorage` del navegador, bajo claves `konex:*`. Eso significa:

- Los datos son de **ese navegador y ese equipo**. Desde otro ordenador se
  empieza de cero.
- Borrar los datos del sitio borra las facturas.
- No hay copia de seguridad ni acceso multiusuario.

Para uso real hace falta una base de datos. Con Vercel lo natural es Postgres
(Neon) o Supabase; el cambio afecta al hook `usePersistido` y a poco más, porque
el estado ya está centralizado.

Para empezar de cero: consola del navegador →
`Object.keys(localStorage).filter(k=>k.startsWith('konex:')).forEach(k=>localStorage.removeItem(k))`

---

## Lo que falta para facturar de verdad

- **Base de datos**, por lo dicho arriba.
- **Verifactu**: registro de facturación encadenado con huella, código QR y
  remisión a la AEAT. El RD-ley 15/2025 lo aplazó al **1 de julio de 2027** para
  autónomos, así que hay margen, pero necesita backend sí o sí.
- **Facturae y FACe**: los ayuntamientos no aceptan PDF. El ERP guarda los DIR3
  y avisa cuando faltan, pero el XML firmado lo sigues generando en B2Brouter.
  Tienen API, así que es automatizable.
- **DIR3 de Vilafranca del Penedès**: es el único ayuntamiento del que no
  constan en las facturas. Pídelos antes de emitir el próximo taller.
- **Régimen de IVA de la formación**: el programa aplica 21 % por defecto. Si tu
  gestoría considera que alguna actividad encaja en el art. 20.Uno.9º, marca la
  casilla «exento» en la línea correspondiente.

---

## Estructura

```
api/anthropic.js      Proxy serverless hacia la API (guarda la clave)
src/KonexERP.jsx      La aplicación entera: motor fiscal, módulos y facturas
src/main.jsx          Punto de entrada de React
src/index.css         Tailwind y estilos de impresión A4
vite.config.js        Build y proxy de /api hacia vercel dev
```
