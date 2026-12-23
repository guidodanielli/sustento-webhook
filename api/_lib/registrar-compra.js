/**
 * Deja registrada una compra aprobada en la tabla `purchases` de Supabase.
 *
 * Lo usan los tres caminos de cobro: el webhook de MercadoPago (pagos únicos y
 * suscripciones del Club), la captura de PayPal y el webhook de Whop.
 *
 * Devuelve { ok, esNueva, id }. `id` es el uuid de la fila nueva (null si era
 * duplicado o si Supabase falló): es el enlace personal de la audioguía.
 * `esNueva` es false cuando ese payment_id ya estaba
 * registrado, o sea cuando la pasarela reenvía la notificación de un pago que ya
 * procesamos. MercadoPago lo hace: el 24/08/2026 reenvió la notificación de un
 * pago del 06/08 y Guido recibió un aviso de venta por algo de 18 días antes.
 * Quien llama tiene que usar ese flag para no avisar ni entregar dos veces.
 *
 * Nunca tira error hacia afuera: si Supabase falla, la entrega del producto al
 * comprador tiene que seguir su curso igual. Solo queda el log en Vercel. En ese
 * caso devuelve esNueva=true, que es el lado seguro: entregar de más molesta
 * menos que no entregar.
 */
export async function registrarCompra({
  productId,
  productName,
  buyerEmail,
  buyerName,
  amount,
  currency,
  paymentMethod,
  paymentId,
  canal = null
}) {
  try {
    const response = await fetch(`${process.env.SUPABASE_URL}/rest/v1/purchases?on_conflict=payment_id`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
        'apikey': process.env.SUPABASE_SERVICE_KEY,
        // on_conflict=payment_id + ignore-duplicates: si ese pago ya existe la
        // respuesta vuelve vacía en vez de tirar 409, y así distinguimos un pago
        // nuevo de una notificación reenviada. Sin el on_conflict de la URL,
        // PostgREST mira la clave primaria (id) y el duplicado igual explota.
        'Prefer': 'resolution=ignore-duplicates,return=representation'
      },
      body: JSON.stringify({
        product_id: productId,
        product_name: productName,
        buyer_email: buyerEmail,
        buyer_name: buyerName || null,
        amount,
        currency,
        payment_method: paymentMethod,
        payment_id: paymentId,
        status: 'approved',
        // Solo suscripciones nuevas de MercadoPago: 'formulario-web' o
        // 'link-directo' (ManyChat). Columna agregada el 05/11/2026.
        ...(canal ? { canal } : {})
      })
    });

    // Supabase devuelve 4xx con el detalle en el body: sin esto el error es invisible.
    if (!response.ok) {
      const detalle = await response.text();
      console.error('Supabase log error:', response.status, detalle);
      // 409 es choque de unicidad: el pago ya estaba. No es un fallo, es un
      // duplicado, y hay que tratarlo como tal aunque el on_conflict falle.
      const duplicado = response.status === 409 || detalle.includes('23505');
      return { ok: false, esNueva: !duplicado, id: null };
    }

    // Array con la fila insertada si es un pago nuevo; vacío si era duplicado.
    const filas = await response.json().catch(() => []);
    const esNueva = Array.isArray(filas) && filas.length > 0;
    if (!esNueva) {
      console.log('Pago duplicado ignorado, payment_id:', paymentId);
    }
    return { ok: true, esNueva, id: esNueva ? filas[0].id : null };
  } catch (err) {
    console.error('Supabase log error:', err);
    return { ok: false, esNueva: true, id: null };
  }
}

/**
 * ¿Esta persona ya compró este producto antes?
 *
 * Sirve para distinguir el alta de una suscripción de sus renovaciones, que es
 * la única forma de no mandarle el mail de bienvenida al Club todos los meses:
 * ni MercadoPago ni Whop exponen un campo confiable para eso.
 *
 * Ante cualquier falla devuelve `false` (lo trata como alta). Es el lado seguro
 * del error: mandar una bienvenida de más molesta menos que no mandar ninguna.
 */
export async function yaCompro({ buyerEmail, productId }) {
  if (!buyerEmail) return false;

  try {
    const query = new URLSearchParams({
      buyer_email: `eq.${buyerEmail}`,
      product_id: `eq.${productId}`,
      select: 'id',
      limit: '1'
    });

    const response = await fetch(
      `${process.env.SUPABASE_URL}/rest/v1/purchases?${query}`,
      {
        headers: {
          'apikey': process.env.SUPABASE_SERVICE_KEY,
          'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_KEY}`
        }
      }
    );

    if (!response.ok) return false;

    const filas = await response.json();
    return Array.isArray(filas) && filas.length > 0;
  } catch (err) {
    console.error('Supabase yaCompro error:', err);
    return false;
  }
}

/**
 * ¿Este pago ya está en `purchases`? Lo usa la revisión diaria de webhook.js
 * para no volver a procesar lo que ya entró.
 *
 * Ante cualquier falla devuelve `true` (lo saltea). Al revés que en yaCompro:
 * si Supabase no responde, registrarCompra tampoco detecta el duplicado, y la
 * revisión mandaría el mismo aviso todos los días. Saltearlo un día no pierde
 * nada, porque la revisión mira tres días hacia atrás.
 */
export async function yaRegistrado(paymentId) {
  try {
    const query = new URLSearchParams({ payment_id: `eq.${paymentId}`, select: 'id', limit: '1' });
    const response = await fetch(`${process.env.SUPABASE_URL}/rest/v1/purchases?${query}`, {
      headers: {
        'apikey': process.env.SUPABASE_SERVICE_KEY,
        'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_KEY}`
      }
    });
    if (!response.ok) return true;
    const filas = await response.json();
    return !Array.isArray(filas) || filas.length > 0;
  } catch (err) {
    console.error('Supabase yaRegistrado error:', err);
    return true;
  }
}
