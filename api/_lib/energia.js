import { issueSignedToken, presignUrl } from '@vercel/blob';
import { programar } from './agenda/resend.js';

/**
 * "Energizate con Sustento": la audioguía. Mails, enlace personal y audios.
 *
 * El enlace personal de cada compra es el uuid de su fila en `purchases`: es al
 * azar, no se adivina, y para cortar un enlace que se compartió alcanza con
 * cambiarle el `status` a esa fila. No vence: la persona vuelve cuando quiere.
 *
 * Los audios viven en el store privado de Vercel Blob. La página de escucha
 * pide a /api/energia links firmados que duran unas horas, así que copiar la
 * dirección de un audio no sirve de mucho.
 */

const SITIO = 'https://www.haceloconsustento.com';
const HORAS_DEL_AUDIO = 6;
const DIAS_HASTA_EL_MAIL_DEL_METODO = 7;

// El `/copy` hace que Google le ofrezca a cada persona su propia copia.
export const TRACKER = 'https://docs.google.com/spreadsheets/d/1OFtVqXihnSF4x7i4GUUGoKmdrM3STGMug1nqCXHzLBE/copy';

// `archivo` tiene que coincidir con el nombre exacto en el store de Blob.
export const AUDIOS = [
  { titulo: 'Qué es la falta de energía', segundos: 197, archivo: 'audioguia-1.mp3' },
  { titulo: 'Alimentación saludable', segundos: 324, archivo: 'audioguia-2.mp3' },
  { titulo: 'Actividad física regular', segundos: 307, archivo: 'audioguia-3.mp3' },
  { titulo: 'Descanso adecuado', segundos: 319, archivo: 'audioguia-4.mp3' },
  { titulo: 'Gestión del estrés', segundos: 226, archivo: 'audioguia-5.mp3' },
  { titulo: 'Vínculos saludables', segundos: 258, archivo: 'audioguia-6.mp3' },
  { titulo: 'Eliminar hábitos tóxicos', segundos: 281, archivo: 'audioguia-7.mp3' }
];

export function linkDeEscucha(compraId) {
  return `${SITIO}/energia/escuchar/?t=${compraId}`;
}

/** Los 7 audios con su link firmado. Tira si Blob falla: la página lo muestra. */
export async function audiosFirmados() {
  const validUntil = Date.now() + HORAS_DEL_AUDIO * 60 * 60 * 1000;
  return Promise.all(AUDIOS.map(async ({ titulo, segundos, archivo }) => {
    const token = await issueSignedToken({ pathname: archivo, operations: ['get'], validUntil });
    const { presignedUrl } = await presignUrl(token, {
      operation: 'get', pathname: archivo, access: 'private', validUntil
    });
    return { titulo, segundos, url: presignedUrl };
  }));
}

// El nombre viene de la cuenta de pago de la persona: se escapa antes del HTML.
function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const P = 'font-size: 1rem; line-height: 1.8; color: #444; margin: 0 0 20px 0;';

function boton(url, texto) {
  return `<div style="text-align: center; margin: 32px 0;">
          <a href="${url}" style="background: #1e6f1d; color: #ffffff; padding: 16px 36px; border-radius: 100px; text-decoration: none; font-family: Arial, sans-serif; font-weight: 600; font-size: 1rem; display: inline-block;">${texto}</a>
        </div>`;
}

function marco(cuerpo, pie = '') {
  return `
    <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; color: #111;">
      <div style="background: #1e6f1d; padding: 28px 40px;">
        <p style="color: #fff; font-family: Arial, sans-serif; font-size: 0.8rem; letter-spacing: 0.15em; text-transform: uppercase; margin: 0; opacity: 0.8;">Hacelo con Sustento</p>
      </div>
      <div style="padding: 48px 40px; background: #f5eee0;">
        ${cuerpo}
        <p style="font-size: 1rem; font-weight: bold; color: #1e6f1d; margin: 0;">Guido 🌱</p>
      </div>
      <div style="background: #111; padding: 20px 40px;">
        <p style="font-size: 0.75rem; color: rgba(255,255,255,0.6); margin: 0; text-align: center;">
          © 2026 Guido Sustento · <a href="${SITIO}" style="color: rgba(255,255,255,0.7);">haceloconsustento.com</a>${pie}
        </p>
      </div>
    </div>
  `;
}

/** El mail que sale apenas se confirma el pago. */
export function mailDeEntrega({ buyerName, link }) {
  const hola = `Buenas${buyerName ? ' ' + buyerName : ''}!! Ya tenés Energizate con Sustento`;
  return {
    subject: 'Ya podés escuchar Energizate con Sustento 🌱',
    html: marco(`
        <h2 style="font-family: Georgia, serif; color: #1e6f1d; font-size: 1.5rem; margin: 0 0 16px 0;">${esc(hola)} 🌱</h2>
        <p style="${P}">Gracias por sumarte. Son 7 audios cortos, para escuchar en orden y a tu ritmo.</p>
        ${boton(link, 'Escuchar los audios')}
        <p style="${P}">Este enlace es tuyo y no vence. Guardá este mail y volvé cuando quieras, desde el celular o la compu.</p>
        <p style="${P}">También tenés el tracker, para registrar 28 días y ver qué te da energía y qué te la saca. Abrilo y tocá <strong>Hacer una copia</strong>: queda en tu Google Drive y lo ves solo vos.</p>
        ${boton(TRACKER, 'Copiar mi tracker')}
        <p style="${P}">Si algo no te abre o te queda una duda, respondé este mail. Lo leo yo.</p>`),
    text: [
      `${hola}.`,
      'Gracias por sumarte. Son 7 audios cortos, para escuchar en orden y a tu ritmo:',
      link,
      'Este enlace es tuyo y no vence. Guardá este mail y volvé cuando quieras, desde el celular o la compu.',
      'También tenés el tracker, para registrar 28 días y ver qué te da energía y qué te la saca. Abrilo y tocá "Hacer una copia":',
      TRACKER,
      'Si algo no te abre o te queda una duda, respondé este mail. Lo leo yo.',
      'Guido'
    ].join('\n\n')
  };
}

/** El mail que sale a los 7 días y habla del Método. */
export function mailDelMetodo({ buyerName, buyerEmail }) {
  const agenda = `${SITIO}/agenda/?utm_source=mail&utm_medium=email&utm_campaign=metodo&utm_content=energia-7dias`;
  const baja = `${SITIO}/api/baja?email=${encodeURIComponent(buyerEmail)}`;
  const hola = `Buenas${buyerName ? ' ' + buyerName : ''}!! Cómo venís con los audios?`;
  return {
    subject: 'Cómo venís con tu energía?',
    html: marco(`
        <h2 style="font-family: Georgia, serif; color: #1e6f1d; font-size: 1.5rem; margin: 0 0 16px 0;">${esc(hola)}</h2>
        <p style="${P}">Pasó una semana. Si todavía no los escuchaste todos, no pasa nada: siguen ahí para cuando tengas un rato.</p>
        <p style="${P}">Si ya arrancaste con el tracker, mirá qué pilar se repite en los días en que tu energía estuvo más baja. Ahí tenés una pista de por dónde empezar.</p>
        <p style="${P}">En los audios te conté el qué. El cómo depende de tu semana, tu trabajo y tu casa, y eso lo trabajamos juntos en el Método Sustento, durante 90 días.</p>
        <p style="${P}">Si querés, lo charlamos en una llamada de 30 minutos. Me contás en qué andás y vemos si es para vos.</p>
        ${boton(agenda, 'Reservar mi llamada')}
        <p style="${P}">Y si ya estás en el Método o preferís contarme cómo te fue, respondé este mail 💚</p>`,
      ` · <a href="${baja}" style="color: rgba(255,255,255,0.7);">Darte de baja</a>`),
    text: [
      hola,
      'Pasó una semana. Si todavía no los escuchaste todos, no pasa nada: siguen ahí para cuando tengas un rato.',
      'Si ya arrancaste con el tracker, mirá qué pilar se repite en los días en que tu energía estuvo más baja. Ahí tenés una pista de por dónde empezar.',
      'En los audios te conté el qué. El cómo depende de tu semana, tu trabajo y tu casa, y eso lo trabajamos juntos en el Método Sustento, durante 90 días.',
      'Si querés, lo charlamos en una llamada de 30 minutos. Me contás en qué andás y vemos si es para vos:',
      agenda,
      'Y si ya estás en el Método o preferís contarme cómo te fue, respondé este mail.',
      'Guido',
      `Darte de baja: ${baja}`
    ].join('\n\n')
  };
}

/**
 * Deja programado en Resend el mail de los 7 días. Nunca tira error: si falla,
 * la persona ya recibió su compra y solo queda el log.
 */
export async function programarMailDelMetodo({ buyerEmail, buyerName }) {
  try {
    await programar({
      from: `Guido Sustento <${process.env.RESEND_FROM_EMAIL}>`,
      reply_to: 'guidosustento.nutri@gmail.com',
      to: buyerEmail,
      ...mailDelMetodo({ buyerName, buyerEmail }),
      scheduledAt: new Date(Date.now() + DIAS_HASTA_EL_MAIL_DEL_METODO * 24 * 60 * 60 * 1000).toISOString()
    });
  } catch (err) {
    console.error('Energía: no se pudo programar el mail de los 7 días:', err);
  }
}
