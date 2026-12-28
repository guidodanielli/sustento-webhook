---
Última actualización: 07/08/2026
---

# CLAUDE.md — Landing Page

Landing page de Guido Sustento y las funciones serverless que procesan pagos, suscripciones y entregas de productos digitales.

---

## URLs

| Qué | URL |
|---|---|
| Landing page pública | `https://www.haceloconsustento.com` |
| API (Vercel) | `https://sustento-webhook.vercel.app` |
| Repo en GitHub | `github.com/guidodanielli/sustento-webhook` |

---

## Stack

| Capa | Tecnología |
|---|---|
| Hosting / deploy | Vercel (auto-deploy en cada push a `main`) |
| Frontend | HTML/CSS/JS vanilla — un solo `index.html` |
| API | Funciones serverless de Vercel (`api/*.js`) |
| Pagos | MercadoPago (principal) + PayPal |
| Email | Resend (`hola@haceloconsustento.com`) |
| Base de datos | Supabase (subscribers + purchases) |
| Dependencias | `resend` y `@vercel/blob` (instaladas con npm) |

**No hay bundler, no hay framework, no hay build step.** El `index.html` se sirve estático; las funciones de `api/` las ejecuta Vercel en el servidor.

---

## Estructura de carpetas

```
Landing Page/
├── CLAUDE.md                    ← este archivo
├── api supabase.txt             ← ⚠️ credenciales sueltas (ver abajo)
├── contenido-GEO-borradores.md  ← borradores SEO que no van al repo
└── sustento-webhook/            ← el repo git (todo el código vive acá)
    ├── index.html               ← landing page principal
    ├── og-image.jpg             ← imagen para Open Graph / WhatsApp
    ├── robots.txt · sitemap.xml
    ├── package.json             ← manifiesto de la raíz (el que manda es el de api/)
    ├── supabase-schema.sql      ← schema de las tablas en Supabase
    ├── api/                     ← SOLO endpoints. Cada archivo acá = una función serverless
    │   ├── crear-preferencia.js ← crea preferencia de pago en MercadoPago
    │   ├── webhook.js           ← MercadoPago: pagos únicos y suscripciones del Club
    │   ├── whop-webhook.js      ← Whop: cobros y bajas del Club
    │   ├── suscripcion.js       ← formulario de /suscribirme/ (Club y Red en pesos)
    │   ├── suscribir.js         ← suscribe email a la lista → manda bienvenida
    │   ├── baja.js              ← baja de la lista de mails (link del pie)
    │   ├── club-miembros.js     ← devuelve el count de miembros del Club
    │   ├── paypal-create-order.js
    │   ├── paypal-capture-order.js
    │   ├── package.json          ← deps (resend, @vercel/blob) y "type": "module"
    │   └── _lib/                 ← código compartido. El `_` hace que NO sean funciones
    │       ├── products.js          ← catálogo de productos (precios y links)
    │       ├── notificar-venta.js   ← avisa a Guido por mail: ventas y bajas
    │       ├── registrar-compra.js  ← deja la compra en Supabase (lo usan los 3 cobros)
    │       ├── entrega.js           ← arma el link de descarga firmado (Vercel Blob)
    │       └── verificar-firma-mp.js ← valida la firma de las notificaciones de MercadoPago

    ├── blog/                    ← artículos SEO (cada uno en su carpeta)
    │   ├── index.html           ← índice del blog
    │   ├── style.css
    │   └── [nombre-del-articulo]/index.html
    └── img/                     ← imágenes del sitio (.webp)
```

---

## Productos (`api/_lib/products.js`)

> 🔄 **Desde el 01/12/2026 el Club ya no se vende: pasó a ser la Comunidad Sustento**, un grupo de WhatsApp abierto y sin cobro (el cobro se cortó el 16/11). En la web:
> - La sección es `#comunidad` (queda un `<span id="club">` vacío para los links viejos). Sin precios ni fecha del próximo seminario: es evergreen.
> - **Todo link a la comunidad pasa por `/comunidad/`**, una página puente que registra la visita (Vercel, Clarity, evento `comunidad_entrada` en GA si hay consentimiento) y a los 1,5 s redirige al grupo. Si cambia el link del grupo, se cambia ahí, en la constante `GRUPO` y en el botón.
> - El quiz sigue usando el `source` `quiz-club` (para no partir la serie histórica), pero el resultado y el mail de bienvenida llevan a la comunidad.
> - `/suscribirme/?plan=club` redirige a `/metodo/#comunidad`; `api/suscripcion.js` ya no acepta `club`. En la agenda, el origen "Club Sustento" pasó a "Comunidad Sustento" (front y `ORIGENES` de `api/_lib/agenda/reservas.js`).
> - Lo de abajo sobre el cobro del Club queda como registro. El webhook de Whop y el de MercadoPago siguen igual porque la Red los usa.

| ID | Nombre | ARS | USD | Cómo se cobra |
|---|---|---|---|---|
| `recetario` | Recetario Digital Sustento | $40.000 | $40 | Pago único por MercadoPago o PayPal, entrega automática con **link firmado que vence a las 24hs** (Vercel Blob) |
| `energia` | Energizate con Sustento (audioguía) | $40.000 | $25 | Pago único por MercadoPago o PayPal, entrega automática con **enlace personal que no vence** (ver abajo) |
| `club` | Club Sustento | $15.000/mes | $10/mes | **Suscripción, con links propios fuera de `products.js`** |

Para agregar o modificar un **producto de pago único**: editar `api/products.js`. El webhook, PayPal y la landing lo leen desde ahí.

### Energizate con Sustento: `/energia/` (armado el 23/12/2026)

- **Landing propia** en `energia/index.html`, sin menú a otros productos, con los dos cobros. A la vuelta del pago (`?pago=ok|pendiente|error`) muestra el resultado ahí mismo (`pagina` en `products.js`).
- **Página de escucha** en `energia/escuchar/?t=<id>`. El `t` es el uuid de la fila en `purchases`. No lleva Clarity, GA ni Vercel a propósito: la dirección es el acceso. Para cortar un enlace, cambiar el `status` de esa fila.
- **`/api/energia`** valida la compra y devuelve los 7 audios con links firmados de 6 h (Blob, en la raíz del store `recetario`: `audioguia-1.mp3` a `-7.mp3`). Es la función **12 de 12**: no entra otra.
- **`api/_lib/energia.js`**: audios, tracker y los dos mails (entrega, y el del Método a los 7 días, que se programa en Resend al comprar).
- Si Supabase no registra la compra no hay enlace: el webhook contesta 500 para que MP reintente y Guido recibe "Venta sin entregar".
- `paypal-capture-order.js` entrega el producto con el que se creó la orden, no el que manda el navegador.

**El Club es la excepción y conviene tenerlo claro.** Desde el 06/08/2026 no se cobra por `products.js` ni por `crear-preferencia.js`: esa ruta generaba un pago de un mes suelto, sin renovación ni acceso automático. Ahora la sección `#club` de la landing y el mail de bienvenida del Club linkean directo a dos suscripciones mensuales reales:

| Moneda | Plataforma | Link | Acceso |
|---|---|---|---|
| USD 10/mes | Whop | `https://whop.com/checkout/plan_5cUpzEWpFAjF7` | Whop manda solo la invitación a la comunidad |
| $15.000 ARS/mes | MercadoPago | `/suscribirme/?plan=club` → plan `99ec2d10aa5b43ea8850df0cef6624a7` | **Manual, pero sin comprobante** (desde el 05/11/2026, ver abajo) |

### Cobro en pesos del Club y la Red: `/suscribirme/` (desde el 05/11/2026)

Los dos productos recurrentes (`club` y `red` en `products.js`, con su `mpPlanId`) se cobran en pesos por un **plan de suscripción de MercadoPago**. Antes de ir al plan, la persona pasa por `suscribirme/index.html?plan=club|red`, que pide nombre, mail y WhatsApp y llama a **`/api/suscripcion`**:

1. Guarda los datos en la tabla `altas_suscripcion` de Supabase (`api/_lib/altas.js`).
2. Le manda a Guido el aviso **"Por pagar"** (`notificarPorPagar`, remitente `Avisos Sustento`: todavía no hay plata).
3. Devuelve el link del plan y la página redirige ahí, en la misma pestaña.

Cuando entra el cobro, `webhook.js` decide si es Club o Red leyendo el plan de la suscripción (`/preapproval/{id}` → `preapproval_plan_id`) y busca el WhatsApp por mail en `altas_suscripcion` para ponerlo en el aviso de venta. Una suscripción cancelada (`subscription_preapproval` con `status: cancelled`) manda `notificarBaja` con el producto. El acceso al grupo **lo sigue dando Guido a mano**: lo eligió él.

🔴 **MercadoPago no avisa de las cuotas de estos planes (05/11/2026).** La primera cuota real de la Red (operación 187905557620, una prueba de un amigo, devuelta) entró aprobada y al webhook no llegó nada, con el panel bien configurado (Pagos + Planes y suscripciones tildados). Lo más probable es que los planes se hayan creado desde la sección de suscripciones de MP y no desde la aplicación. Crear planes nuevos por API no se pudo: el MCP de Vercel no deja leer `MP_ACCESS_TOKEN` (403), y está bien que así sea. Dos arreglos:

- **Revisión diaria** (`revisionDiaria` en `webhook.js`, cron de `vercel.json` a las 12 UTC = 9 h AR). Un `GET` a `/api/webhook` busca en `/v1/payments/search` los cobros aprobados de los últimos 3 días, se queda con las cuotas de plan, saltea las que ya están en `purchases` (`yaRegistrado`) y procesa el resto por el mismo camino que un aviso. Los cobros sueltos no los mira (avisan solos por la `notification_url` de la preferencia), y las transferencias del Método tampoco. Si existe `CRON_SECRET` en Vercel, exige el header del cron. El aviso puede tardar hasta un día; el "Por pagar" sigue llegando al instante.
- **La cuota llegó sin ninguna marca de suscripción:** sin `preapproval_id`, sin `operation_type: recurring_payment`, sin `external_reference`, solo `description: "Red Sustento"` y $10.000. Ahora también se reconoce por `point_of_interaction` (tipo `SUBSCRIPTIONS`, `transaction_data.subscription_id` / `plan_id`) y, si no, por nombre del plan + monto (`cuotaPorNombre`: tienen que coincidir los dos). Un cobro que igual no se reconoce deja en el log `MP cobro sin producto:` con esos campos.

**ManyChat manda directo al plan de MP, a propósito (05/11/2026).** El flujo "comentá RED" de Instagram da el link del plan sin pasar por `/suscribirme/`: desde el chat es más cómodo. Esas altas no dejan fila en `altas_suscripcion`, así que no hay aviso "Por pagar" ni WhatsApp, y el aviso de venta llega recién con la revisión diaria. Para distinguirlas, `purchases.canal` guarda `formulario-web` o `link-directo` en cada suscripción nueva de MP, y el aviso de venta muestra la fila **"Cómo llegó"**. Ojo: alguien que llenó el formulario pero pagó con una cuenta de MP de otro mail también queda como `link-directo`.

🔴 **Por qué el plan y no una suscripción armada por API:** la de API exige que el mail coincida con el de la cuenta de MercadoPago de quien paga y, si no coincide, el pago se cae. El plan acepta cualquier cuenta. La contra es que el pago no trae nuestros datos: si alguien paga con una cuenta de otro mail, el aviso de venta sale sin WhatsApp. Por eso existe el aviso "Por pagar", que ya lo trae.

Los dólares no cambiaron: Club por Whop, Red por WhatsApp (decisión de Guido, hasta que alguien quiera pagar en USD).

La entrada `club` de `products.js` sigue existiendo porque el webhook la necesita para los pagos únicos viejos (hay uno del 06/08/2026). Para cambiar precios del Club hay que editar los dos links **y** los textos de la landing y de `suscribir.js`, no `products.js`.

**Qué incluye el Club, y es fácil escribirlo mal:** recetas nuevas **todas las semanas** y **un seminario en vivo por mes**. La cadencia semanal es el mayor diferencial del producto. Hasta el 26/08/2026 la landing decía "recetas nuevas todos los meses" en tres lugares (la lista de `#club`, la respuesta del FAQ y el JSON-LD del FAQ) y el mail de bienvenida del Club decía lo mismo: estaba subvendiendo el producto. Si se toca ese texto, **son cuatro lugares**, no uno.

---

## Flujo de pago (MercadoPago)

1. Usuario hace clic en "Comprar" → la landing llama a `/api/crear-preferencia` con el `productId`
2. `crear-preferencia.js` crea la preferencia en MP y devuelve el `init_point`
3. La landing redirige al checkout de MP
4. Usuario paga → MP llama al webhook en `https://sustento-webhook.vercel.app/api/webhook`
5. `webhook.js` verifica el pago con la API de MP, luego en paralelo:
   - Envía el email al comprador (Resend): link de descarga si es descargable, bienvenida si es el Club
   - Loguea la compra en Supabase (`purchases`)

---

## Funciones API

**`/api/suscribir`** — Formulario de la landing y quiz (captura de email)
- Guarda en Supabase `subscribers` con deduplicación silenciosa
- Si el email es nuevo, envía el email de bienvenida
- El mail de bienvenida **cambia según el `source`**: quien pidió el Club recibe el del Club, quien pidió el Método recibe la invitación a la llamada, etc. Los textos están en la constante `VARIANTES` del mismo archivo
- **Las cinco variantes entregan el Mini Recetario, y va primero**, apenas después del saludo (constante `REGALO`). La persona dejó el mail por eso: si el material no aparece arriba de todo, el mail incumple lo que prometió el quiz
- **Las cinco cierran pidiendo que respondan el mail** (constante `RESPONDEME`). Ese pedido se sacó a propósito del PDF: adentro de un PDF obliga a cerrarlo y volver a la casilla, y además las respuestas le dicen a Gmail que estos mails son deseados
- Todos los mails llevan link de baja y los headers `List-Unsubscribe` (ayuda a no caer en Promociones de Gmail)

**`api/_lib/notificar-venta.js`** — No es un endpoint, es una función que usan `webhook.js` y `paypal-capture-order.js`
- Manda un mail a `guidosustento.nutri@gmail.com` por cada venta aprobada, con producto, comprador, monto, medio de pago e ID
- Si el producto no es descargable (el Club), el mail recuerda las dos cosas que hay que hacer a mano: dar el acceso y anotar que el cobro por MercadoPago o PayPal es de un mes solo
- Si el aviso falla no corta la entrega del producto: solo queda el error en los logs de Vercel
- Distingue **alta** de **renovación**: en una renovación el comprador no recibe nada (ya está adentro) y el aviso a Guido cambia de asunto. Ni MercadoPago ni Whop exponen un campo confiable para esto, así que se resuelve preguntándole a Supabase si esa persona ya compró el producto (`yaCompro()` en `api/_lib/registrar-compra.js`)
- También manda el **aviso de baja** (`notificarBaja()`) cuando alguien cancela en Whop. Antes una cancelación no llegaba a ningún lado
- **Cada tipo de aviso usa su propio nombre de remitente** (`remitente()`): `Ventas Sustento` para venta o renovación, `Avisos Sustento` para una baja, `Lista Sustento` para un alta a la lista. Hasta el 26/08/2026 los tres salían como "Ventas Sustento" y un alta se leía como si hubiera entrado plata: en la bandeja el nombre del remitente pesa más que el asunto. **Un aviso nuevo elige su remitente según si hubo dinero o no**

**`/api/whop-webhook`** — Suscripciones del Club por Whop (desde el 07/08/2026)
- Verifica la firma con el esquema **Standard Webhooks**: headers `webhook-id`, `webhook-timestamp` y `webhook-signature`, HMAC-SHA256 sobre `"{id}.{timestamp}.{body}"` con el secret en base64. Rechaza con 401 la firma inválida, el body alterado y los eventos de más de 5 minutos
- Necesita el body **sin parsear** (`bodyParser: false`), porque la firma se calcula sobre el texto crudo
- Eventos: `payment.succeeded` (registra la plata y avisa), `membership.deactivated` (avisa la baja), `membership.activated` (solo log: la plata la reporta el evento de pago, duplicar acá inflaría el conteo)
- ✅ **Funcionando desde el 26/08/2026 o antes.** Ese día entró una renovación real por Whop, con su `payment_id`, y el aviso salió bien. O sea que el webhook está creado en el dashboard y `WHOP_WEBHOOK_SECRET` está cargada en Vercel. Los nombres de los campos del payload, que estaban tomados de la documentación y no de un evento real, quedaron confirmados
- El monto que reporta Whop puede ser menor al precio de lista si el socio entró con un precio viejo. Hay al menos un socio de lanzamiento a USD 6,99 contra los USD 10 actuales: **un monto raro no es necesariamente un bug**, conviene preguntar antes de tocar nada

**Suscripciones de MercadoPago en `webhook.js`**
- **MercadoPago avisa en dos formatos y no deja elegir.** El de webhooks manda `type` + `data.id` (en el cuerpo o en la query); el viejo (IPN) manda `topic` + `id` en la query, o un `resource` que a veces es la URL completa del recurso y a veces el id pelado. `extraerTipo()` y `extraerEventId()` miran en los cuatro lugares. Hasta el 26/08/2026 solo se leía `data.id`, así que un IPN moría con 400: el pago no quedaba en `purchases`, no salía aviso, y como `yaCompro()` mira esa tabla, la cuota siguiente de esa persona habría aparecido como venta nueva
- El evento es `subscription_authorized_payment` y su `data.id` **no es el ID del pago**: es el de la factura. Hay que pedir `/authorized_payments/{id}`, sacar `payment.id` de ahí y recién entonces pedir el pago normal, que es el único que trae el mail del pagador
- Toda factura de suscripción es recurrente, y **también todo `payment` con `operation_type: recurring_payment` o `metadata.preapproval_id`**: las cuotas de los planes no traen nuestro `external_reference`, y hasta el 23/10/2026 se anotaban como Recetario. **De qué producto es** (Club o Red) se decide por el `preapproval_plan_id` de la suscripción (`productoRecurrente`); si no se puede leer, cae al Club. Hasta el 05/11/2026 todo se asumía del Club, aunque la Red ya cobraba por su propio plan
- **Un cobro sin `external_reference` reconocible no es de la web** (link de pago, transferencia, cobro del Método). No se le manda nada a quien pagó: queda en `purchases` como `mercadopago-otro` y Guido recibe `notificarCobroSinProducto`. Hasta el 23/10/2026 caía en `recetario` por defecto
- **El mail al comprador sale antes del aviso a Guido**, y si Resend devuelve error el aviso llega como `⚠️ Venta sin entregar` con el link. La compra ya está registrada, así que MP no reintenta: sin ese aviso, nadie se enteraba
- Los ids de pago y de factura se aceptan **solo si son números**: van pegados a la URL de la API de MP con el token
- ✅ **Verificado el 26/08/2026.** La URL de notificación estaba puesta desde antes. Guido mandó una notificación de prueba desde `Developers → Webhooks → Simular` y el endpoint contestó **200**. Con un id de pago inventado la respuesta correcta es `200` con `{"status":404}`: significa "recibí el aviso, fui a buscar ese pago y no existe". Un 400 o un 500 ahí sí serían un problema

**`api/_lib/entrega.js`** — No es un endpoint. Arma el link de descarga de los productos digitales
- El PDF vive en un **store privado de Vercel Blob** y cada compra genera su propio link firmado, que **vence a las 24hs**. Antes se mandaba un link de Drive permanente: quien compraba podía reenviarlo y el que lo recibía tenía el Recetario completo sin pagar
- **Si algo de Blob falla, se cae al `driveUrl` de siempre.** Una venta cobrada entrega el producto igual, aunque sea con el link viejo. Por eso se puede deployar antes de que exista el store
- Antes de firmar, confirma con un pedido `head` que el archivo esté realmente en el store. Sin ese chequeo, un store creado con el PDF todavía sin subir daría un link impecable que del otro lado es un 404, que es peor que el link viejo: el comprador no recibe nada y nosotros creemos que sí
- El mail avisa que el link vence y ofrece responder para pedir uno nuevo. **Es la contra de este cambio:** quien compra y no descarga en 24hs tiene que escribir
- El store se llama `recetario`, es **privado** (no se puede cambiar después) y está en la región **GRU1**, San Pablo. Creado el 03/09/2026
- El PDF está en la raíz del store como `recetario-digital-sustento.pdf`, 52 MB. `blobPathname` en `products.js` tiene que coincidir con ese nombre exacto: el store lo manda en el `content-disposition` y es el que ve el comprador al guardar el archivo. ⚠️ **Al resubirlo desde una Mac, no escribir el `.pdf` al renombrar:** macOS esconde las extensiones y el archivo termina como `.pdf.pdf`. Ya pasó una vez el 03/09/2026

**`api/_lib/verificar-firma-mp.js`** — No es un endpoint. Verifica la firma de las notificaciones de MercadoPago
- MP manda el header `x-signature` con `ts` y `v1`. Se arma el manifest `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` y se le calcula HMAC-SHA256 con `MP_WEBHOOK_SECRET`. Si da igual a `v1`, la notificación es auténtica
- El `data.id` sale del **query param**, no del cuerpo, y va en minúsculas cuando es alfanumérico
- 🔴 **Las notificaciones IPN (las del formato viejo, con `topic`) NO traen firma y son legítimas igual.** Por eso se distingue `sin-firma` de `invalida`: rechazar las dos por igual rompería ventas que hoy funcionan
- 🟢 **Modo estricto prendido el 08/09/2026.** `MP_FIRMA_ESTRICTA=true` está cargada en Vercel y una firma inválida se corta con 401. Verificado por los dos lados sobre el mismo deploy: el simulador de MercadoPago (evento Pago, Data ID `123456`) devuelve `MP firma: ok` y 200, y un POST con un `v1` inventado devuelve `MP firma INVÁLIDA` y 401
- 🔴 **El modo estricto solo rechaza lo que trae firma y no coincide.** Una notificación sin firma sigue pasando, esté prendido o no. Si alguna vez tumbara una venta real, se revierte borrando la variable en Vercel y **deployando de nuevo**: sin deploy nuevo la variable no cambia nada
- 🔴 **Los logs de Vercel duran 1 hora** en el plan Hobby. Cualquier verificación contra el log hay que hacerla dentro de esa hora

**`/api/baja`** — Baja de la lista de mails
- `GET` con `?email=` cuando la persona hace clic en el pie del mail (devuelve una página de confirmación); `POST` para el botón nativo de Gmail
- No borra la fila: le pone el tag `baja` en `subscribers`. **Cualquier envío masivo futuro tiene que filtrar por ese tag**

**`/api/club-miembros`** — Banner de urgencia en la landing
- Suma `BASE_MIEMBROS` + los miembros del Club registrados en Supabase
- Cuenta **personas, no pagos**: deduplica por mail, porque una suscripción mensual deja una fila por mes y sin eso un miembro de seis meses figuraría como seis
- `BASE_MIEMBROS` (12) son los que entraron antes de que existieran los webhooks. Es un número histórico: **ya no hay que tocarlo**, los nuevos se suman solos

---

## Tablas en Supabase

**`subscribers`**
```
email    TEXT  UNIQUE   (la PK es un uuid `id`, no el email)
name     TEXT
source   TEXT   (ej: "formulario-web", "quiz-club")
tags     JSONB
motivo   TEXT   (respuesta abierta del quiz, opcional)
origen   TEXT   (utm_source o dominio referidor, opcional)
```

`motivo` y `origen` se agregaron el 24/08/2026. Que el email sea UNIQUE y **no**
PK importa: por eso toda inserción que quiera ignorar duplicados necesita
`?on_conflict=email` en la URL, y `purchases` lo mismo con `payment_id`. Sin ese
parámetro PostgREST resuelve el choque contra la PK (un uuid nuevo cada vez),
nunca lo detecta, y el duplicado vuelve como 409. Está explicado en detalle en el
`CLAUDE.md` de la carpeta de arriba.

**`purchases`**
```
product_id      TEXT
product_name    TEXT
buyer_email     TEXT
buyer_name      TEXT
amount          NUMERIC
currency        TEXT
payment_method  TEXT   ("mercadopago" | "paypal")
payment_id      TEXT
status          TEXT   ("approved")
```

El schema completo está en `supabase-schema.sql`.

---

## Variables de entorno (Vercel)

Todas las credenciales viven en el panel de Vercel, nunca en el código.

| Variable | Para qué |
|---|---|
| `MP_ACCESS_TOKEN` | API de MercadoPago |
| `RESEND_API_KEY` | Envío de emails |
| `RESEND_FROM_EMAIL` | Dirección de origen del email |
| `SUPABASE_URL` | Endpoint de Supabase |
| `SUPABASE_SERVICE_KEY` | Clave de servicio de Supabase |
| `PAYPAL_CLIENT_ID` | API de PayPal |
| `PAYPAL_CLIENT_SECRET` | API de PayPal |
| `WHOP_WEBHOOK_SECRET` | Firma del webhook de Whop — ✅ cargada (confirmado con la renovación real del 26/08/2026) |
| `MP_WEBHOOK_SECRET` | Firma del webhook de MercadoPago — ✅ cargada el 07/08/2026 |
| `MP_FIRMA_ESTRICTA` | `true` hace que una firma inválida de MP se rechace con 401. ✅ **Cargada el 08/09/2026** y verificada con el simulador de MercadoPago. Borrarla vuelve al modo observación, pero hay que deployar de nuevo |
| `BLOB_STORE_ID` + `VERCEL_OIDC_TOKEN` | Las pone Vercel solo al conectar el store de Blob al proyecto. No se cargan a mano |

---

## 🔴 El límite de 12 funciones del plan Hobby

**Vercel convierte en función serverless a cada archivo `.js` que esté adentro de `api/`, sea un endpoint o no.** El plan Hobby permite 12 por deploy, y el proyecto había llegado a 11 con archivos que no eran endpoints: `products.js`, `notificar-venta.js` y `registrar-compra.js` contaban aunque nadie los llame por HTTP.

El 03/09/2026 un cambio que sumaba dos archivos hizo 13 y **el build falló entero** con `exceeded_serverless_functions_per_deployment`. Quedaron 8 funciones después de mover el código compartido a **`api/_lib/`**: Vercel no convierte en función a nada que empiece con guion bajo, y lo empaqueta dentro de la función que lo importa.

🔴 **Por qué `api/_lib/` y no una carpeta `lib/` en la raíz, que fue el primer intento y falló dos veces:** este proyecto instala las dependencias **adentro de `api/`**, no en la raíz. El `api/package.json` es el que declara `"type": "module"` y las dependencias. Un archivo fuera de `api/` queda sin ese manifiesto: las funciones construyen bien pero **explotan al invocarlas** con `Cannot find module 'resend'`, y borrar ese `package.json` rompe el build entero con `ENOENT`. El guion bajo resuelve el conteo sin tocar nada de eso.

**La regla, de acá en adelante: en `api/` va solo lo que se llama por HTTP.** Todo lo demás va a `api/_lib/` y se importa con `./_lib/`.

---

## Cómo deployar

Guido no usa terminal. El flujo es:

1. Editar el archivo en GitHub web (o GitHub Desktop)
2. Hacer commit a `main`
3. Vercel detecta el push y deploya automáticamente en ~1 minuto

No hay que tocar nada más. Si un deploy falla, revisar el panel de Vercel para ver el error de build.

---

## Advertencia: credenciales sueltas

`api supabase.txt` en la raíz de esta carpeta contiene la URL y la service key de Supabase en texto plano. Ese archivo **no debe entrar al repo** (ya está fuera del `sustento-webhook/` así que git no lo ve, pero tampoco conviene tenerlo ahí indefinidamente). Las credenciales reales viven en Vercel; este archivo es un recordatorio que quedó. Cuando ya no lo necesites, borrarlo.

---

## Medición

- **Vercel Web Analytics** (`/_vercel/insights/script.js`): mide visitas, pero en plan Hobby **no se puede leer por API** (`aggregate_pageviews` y `aggregate_events` devuelven 404, probado otra vez el 05/11/2026) y los eventos custom (`window.va`) no se ven en el panel. Solo el panel muestra visitas, países y dispositivos.
- **Microsoft Clarity** (proyecto `z8ypc6axvc`, cuenta de `guidosustento.nutri@gmail.com`, desde el 05/11/2026): gratis, mapas de calor, hasta dónde baja la gente, grabaciones anónimas, referidores. El snippet va justo después del de Vercel en las 10 páginas públicas. **No** está en `agenda/gestionar/` a propósito (ahí se ve la reserva de la persona). Por defecto enmascara lo que se escribe en los formularios. Está declarado en `privacidad/`. Una página nueva tiene que llevar los dos scripts.
- **Origen de la visita: `origen.js`** (desde el 05/11/2026), cargado en el `<head>` de las 10 páginas públicas. Gana la **primera página de la visita** (sessionStorage, dura lo que la pestaña): pasar por el blog y volver ya no pisa la etiqueta con "haceloconsustento.com", y el `utm_source=blog` de los links internos solo cuenta si la visita empezó sin datos. Expone `window.origenSustento` (`source`, `content`, `texto`). Lo leen la home (`origenVisita`, `agendaConUtm`), la agenda, la Red y Suscribirme. Desde ese día `reservas.utm_source` guarda solo el utm_source (`ig-bio`), no el texto aplanado (`ig-bio-social-link-in-bio`) de antes: al comparar fechas, tener en cuenta los dos formatos. Una página nueva tiene que cargar `origen.js`.
- **Google Analytics 4** (`G-XWB479SER1`, desde el 01/12/2026): guarda 14 meses y separa por utm, que es lo que Vercel Hobby no hace. Lo lee también la mentora de marketing. Va en el `<head>` de las **11** páginas (incluida `agenda/gestionar/`) con el consentimiento en `denied`, y `cookies.js` lo carga **solo si la persona toca "Aceptar"** en el aviso de cookies (`localStorage.sustento_cookies` = `si`/`no`). Sin aceptar, `gtag.js` ni se descarga. El primer hit de la pestaña usa el utm guardado por `origen.js`, así una campaña cuenta aunque la persona acepte recién en la segunda página. El parámetro `t` de la agenda nunca va a Google. `track()` de `agenda/agenda.js` manda cada evento también a GA: **`agenda_reserva_ok` es la reserva confirmada**. Una página nueva tiene que llevar el bloque de GA y `cookies.js`. El aviso **no** frena a Clarity (sigue como antes).
- **Supabase** es lo único consultable desde acá: `subscribers.origen`/`source`, `reservas.utm_source`/`utm_content`/`origen`, `purchases`.

## SEO y blog

Los artículos del blog viven en `blog/[slug]/index.html`. Cada uno es un HTML estático independiente. Los borradores de contenido GEO están en `contenido-GEO-borradores.md` (raíz de `Landing Page/`, fuera del repo).
