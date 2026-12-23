import { Resend } from 'resend';
import { PRODUCTS } from './_lib/products.js';
import { notificarVenta } from './_lib/notificar-venta.js';
import { registrarCompra } from './_lib/registrar-compra.js';
import { linkDeDescarga, HORAS_DE_VIDA } from './_lib/entrega.js';
import { linkDeEscucha, mailDeEntrega, programarMailDelMetodo } from './_lib/energia.js';

const resend = new Resend(process.env.RESEND_API_KEY);

const ALLOWED_ORIGINS = [
  'https://www.haceloconsustento.com',
  'https://haceloconsustento.com'
];

const PAYPAL_BASE = process.env.PAYPAL_MODE === 'sandbox'
  ? 'https://api-m.sandbox.paypal.com'
  : 'https://api-m.paypal.com';

async function getPayPalToken() {
  const creds = Buffer.from(
    `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString('base64');

  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${creds}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  const data = await res.json();
  return data.access_token;
}

// Va junto al HTML: un mail que viaja solo en HTML le parece envio masivo a
// Gmail y termina en Promociones.
function textoDescarga({ buyerName, product, link }) {
  return [
    `Hola${buyerName ? ' ' + buyerName : ''}! Tu ${product.name} ya es tuyo.`,
    'Gracias por tu compra. Este es el link para descargarlo:',
    link.url,
    link.expira
      ? `El link vale por ${HORAS_DE_VIDA} horas, asi que bajate el archivo y guardalo en tu compu. Si se te vencio, respondeme este mail y te mando uno nuevo.`
      : null,
    'Si tenés alguna duda, me encontrás en Instagram como @guido.sustento.',
    'Que lo disfrutes!',
    'Guido'
  ].filter(Boolean).join('\n\n');
}

function buildEmail({ buyerName, product, link }) {
  return `
    <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; color: #111;">
      <div style="background: #1e6f1d; padding: 28px 40px;">
        <p style="color: #fff; font-family: Arial, sans-serif; font-size: 0.8rem; letter-spacing: 0.15em; text-transform: uppercase; margin: 0; opacity: 0.8;">Hacelo con Sustento</p>
      </div>
      <div style="padding: 48px 40px; background: #f5eee0;">
        <h2 style="font-family: Georgia, serif; color: #1e6f1d; font-size: 1.5rem; margin-bottom: 16px;">
          ¡Hola${buyerName ? ' ' + buyerName : ''}! Tu ${product.name} ya es tuyo. 🌱
        </h2>
        <p style="font-size: 1rem; line-height: 1.8; color: #444; margin-bottom: 20px;">
          Gracias por tu compra. Acá abajo encontrás el link para descargar tu ${product.name}.
        </p>
        <div style="text-align: center; margin: 36px 0;">
          <a href="${link.url}" style="background: #1e6f1d; color: #ffffff; padding: 16px 36px; border-radius: 100px; text-decoration: none; font-family: Arial, sans-serif; font-weight: 600; font-size: 1rem; display: inline-block;">
            📥 Descargar ${product.name}
          </a>
        </div>
        ${link.expira ? `<p style="font-size: 0.95rem; line-height: 1.7; color: #444; margin-bottom: 20px; text-align: center;">
          El link vale por ${HORAS_DE_VIDA} horas, así que bajate el archivo y guardalo en tu compu. Si se te venció, respondeme este mail y te mando uno nuevo.
        </p>` : ''}
        <p style="font-size: 0.88rem; color: #888; margin-bottom: 20px; text-align: center;">
          Si el botón no funciona, copiá este link:<br>
          <a href="${link.url}" style="color: #1e6f1d;">${link.url}</a>
        </p>
        <p style="font-size: 1rem; line-height: 1.8; color: #444; margin-bottom: 20px;">
          Si tenés alguna duda, me encontrás en Instagram como <strong>@guido.sustento</strong>.
        </p>
        <p style="font-size: 1rem; color: #444; margin-bottom: 4px;">¡Que lo disfrutes!</p>
        <p style="font-size: 1rem; font-weight: bold; color: #1e6f1d; margin: 0;">Guido 🌱</p>
      </div>
      <div style="background: #111; padding: 20px 40px;">
        <p style="font-size: 0.75rem; color: rgba(255,255,255,0.3); margin: 0; text-align: center;">
          © 2026 Guido Sustento · <a href="https://www.haceloconsustento.com" style="color: rgba(255,255,255,0.4);">haceloconsustento.com</a>
        </p>
      </div>
    </div>
  `;
}

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { orderID, productId = 'recetario' } = req.body || {};
  if (!orderID) return res.status(400).json({ error: 'No orderID' });

  let product = PRODUCTS[productId] || PRODUCTS['recetario'];

  try {
    const token = await getPayPalToken();

    const captureRes = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${orderID}/capture`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const capture = await captureRes.json();

    if (capture.status !== 'COMPLETED') {
      return res.status(400).json({ error: 'Pago no completado', status: capture.status });
    }

    // Manda el producto con el que se creó la orden, no el que dice el
    // navegador: si no, se podría pagar el más barato y pedir el más caro.
    product = PRODUCTS[capture.purchase_units?.[0]?.reference_id] || product;

    const payer = capture.payer;
    const buyerEmail = payer?.email_address;
    const buyerName = payer?.name?.given_name;
    const captureUnit = capture.purchase_units?.[0]?.payments?.captures?.[0];
    const amount = parseFloat(captureUnit?.amount?.value || product.usd);

    // Se registra antes de entregar. Si el pago ya estaba, es una captura
    // repetida: no se reenvia el link ni se avisa de nuevo.
    const { esNueva, id: compraId } = await registrarCompra({
      productId: product.id,
      productName: product.name,
      buyerEmail,
      buyerName,
      amount,
      currency: 'USD',
      paymentMethod: 'paypal',
      paymentId: orderID
    });

    if (!esNueva) {
      console.log('PayPal: orden ya procesada, no se reenvia. id:', orderID);
      return res.status(200).json({ success: true, duplicado: true });
    }

    // La audioguía: enlace personal a la página de escucha, sin vencimiento.
    if (product.escucha) {
      const enlace = compraId ? linkDeEscucha(compraId) : null;
      let entregaFallida = !enlace;
      if (enlace) {
        try {
          const { error } = await resend.emails.send({
            from: `Guido Sustento <${process.env.RESEND_FROM_EMAIL}>`,
            reply_to: 'guidosustento.nutri@gmail.com',
            to: buyerEmail,
            ...mailDeEntrega({ buyerName, link: enlace })
          });
          if (error) throw new Error(JSON.stringify(error));
        } catch (err) {
          entregaFallida = true;
          console.error('No salió el mail al comprador. orden:', orderID, err);
        }
      }
      if (!entregaFallida) await programarMailDelMetodo({ buyerEmail, buyerName });
      await notificarVenta({
        product, buyerEmail, buyerName, amount,
        currency: 'USD', paymentMethod: 'PayPal', paymentId: orderID,
        entregaFallida, linkEntrega: enlace
      });
      return res.status(200).json({ success: true, entregaFallida });
    }

    // Se firma con la compra ya confirmada, para que las 24hs del link
    // empiecen a correr cuando sale el mail y no antes.
    const link = await linkDeDescarga(product);

    await Promise.all([
      resend.emails.send({
        from: `Guido Sustento <${process.env.RESEND_FROM_EMAIL}>`,
        reply_to: 'guidosustento.nutri@gmail.com',
        to: buyerEmail,
        subject: `¡Acá está tu ${product.name}! 🌿`,
        html: buildEmail({ buyerName, product, link }),
        text: textoDescarga({ buyerName, product, link })
      }),
      notificarVenta({
        product,
        buyerEmail,
        buyerName,
        amount,
        currency: 'USD',
        paymentMethod: 'PayPal',
        paymentId: orderID
      })
    ]);

    return res.status(200).json({ success: true });

  } catch (error) {
    console.error('PayPal capture error:', error);
    return res.status(500).json({ error: 'Error interno' });
  }
}
