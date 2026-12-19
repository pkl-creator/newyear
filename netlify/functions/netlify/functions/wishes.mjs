// 第一秒 · 愿望留存 API（Netlify Function v2 + Netlify Blobs）
// GET  /api/wishes  → { wishes: [ { i, t, n, s }, ... ] }
// POST /api/wishes  → 请求体 { i, t, n, s }（i=愿望 id，t=正文，n=署名，s=时间戳），返回 { ok: true }
// 页面本体在 GitHub Pages，所以这里手动带 CORS 头，并且接受 text/plain 的「简单请求」免预检。
import { getStore } from '@netlify/blobs';

const STORE = 'first-second-2027';
const PREFIX = 'wish/';
const MAX_LIST = 500;
// 管理口令只从 Netlify 环境变量读取（站点配置 → Environment variables → ADMIN_KEY），不写进仓库。
// 未配置时管理删除接口自动关闭。仅用于删除测试数据。
const ADMIN_KEY = (typeof process !== 'undefined' && process.env && process.env.ADMIN_KEY) || '';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store'
};

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS)
  });
}

function sameKey(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  var r = 0;
  for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function clean(o) {
  if (!o || typeof o !== 'object') return null;
  const id = typeof o.i === 'string' ? o.i.trim() : '';
  if (!/^[a-zA-Z0-9_-]{6,60}$/.test(id)) return null;
  let t = typeof o.t === 'string' ? o.t.replace(/[\u0000-\u001f]/g, '').trim() : '';
  if (!t) return null;
  t = Array.from(t).slice(0, 42).join('');
  let n = typeof o.n === 'string' ? o.n.replace(/[\u0000-\u001f]/g, '').trim() : '';
  n = Array.from(n).slice(0, 12).join('');
  let s = typeof o.s === 'number' && isFinite(o.s) ? o.s : Date.now();
  if (s < 1700000000000 || s > Date.now() + 366 * 86400000) s = Date.now();
  return { i: id, t: t, n: n, s: s };
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  let store;
  try {
    store = getStore({ name: STORE, consistency: 'strong' });
  } catch (e) {
    try { store = getStore(STORE); } catch (e2) { return json({ ok: false, error: 'store unavailable' }, 500); }
  }

  try {
    if (req.method === 'GET') {
      const listed = await store.list({ prefix: PREFIX });
      const keys = (listed && listed.blobs ? listed.blobs : []).map(function (b) { return b.key; }).slice(0, MAX_LIST);
      const rows = await Promise.all(keys.map(async function (k) {
        try { return await store.get(k, { type: 'json' }); } catch (e) { return null; }
      }));
      const wishes = rows.filter(function (w) { return w && typeof w.t === 'string' && typeof w.i === 'string'; });
      return json({ wishes: wishes });
    }

    if (req.method === 'POST') {
      const body = await req.text();
      if (!body || body.length > 2000) return json({ ok: false, error: 'bad size' }, 400);
      let o = null;
      try { o = JSON.parse(body); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
      const w = clean(o);
      if (!w) return json({ ok: false, error: 'invalid wish' }, 400);
      await store.setJSON(PREFIX + w.i, w);
      return json({ ok: true, i: w.i }, 200);
    }

    if (req.method === 'DELETE') {
      const key = req.headers.get('x-admin-key') || '';
      if (!ADMIN_KEY) return json({ ok: false, error: 'not enabled' }, 403);
      if (!sameKey(key, ADMIN_KEY)) return json({ ok: false, error: 'forbidden' }, 403);
      const url = new URL(req.url);
      const id = url.searchParams.get('id');
      try {
        if (id) {
          if (!/^[a-zA-Z0-9_-]{6,60}$/.test(id)) return json({ ok: false, error: 'bad id' }, 400);
          await store.delete(PREFIX + id);
          return json({ ok: true, deleted: id }, 200);
        }
        if (url.searchParams.get('all') === '1') {
          const listed = await store.list({ prefix: PREFIX });
          const blobs = (listed && listed.blobs) ? listed.blobs : [];
          for (const b of blobs) await store.delete(b.key);
          return json({ ok: true, deleted: blobs.length }, 200);
        }
        return json({ ok: false, error: 'nothing to delete' }, 400);
      } catch (e) {
        return json({ ok: false, error: 'delete failed' }, 500);
      }
    }

    return json({ ok: false, error: 'method not allowed' }, 405);
  } catch (e) {
    return json({ ok: false, error: 'server error' }, 500);
  }
}

export const config = { path: '/api/wishes' };
