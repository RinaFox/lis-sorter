// Мостик Лисьих списков: пропускает только чтение закреплённого файла из Telegram.
const ALLOW = 'https://rinafox.github.io';
const OK = /^\/(bot\d+:[A-Za-z0-9_-]+\/(getChat|getFile)|file\/bot\d+:[A-Za-z0-9_-]+\/[\w\-./]+)$/;

export default {
  async fetch(req) {
    const cors = {
      'Access-Control-Allow-Origin': ALLOW,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Vary': 'Origin'
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'GET') return new Response('no', { status: 405, headers: cors });
    const u = new URL(req.url);
    if (!OK.test(u.pathname)) return new Response('not found', { status: 404, headers: cors });
    const r = await fetch('https://api.telegram.org' + u.pathname + u.search);
    const h = new Headers(cors);
    h.set('Content-Type', r.headers.get('Content-Type') || 'application/json');
    return new Response(r.body, { status: r.status, headers: h });
  }
};
