/* Lector heurístico de extractos bancarios (PDF con texto y CSV).
   No depende del navegador: se puede probar con Node. */
(function (root) {
  'use strict';

  const MONTHS = { ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12 };
  const MON = '(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:tiembre)?|set(?:iembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?|jan|apr|aug|dec)\\b\\.?';
  const yr = (s) => (s.length === 2 ? 2000 + +s : +s);

  const DATE_RES = [
    { re: /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/, f: (m) => [+m[1], +m[2], +m[3]] },
    { re: /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b(?![.,]\d)/, f: (m) => [yr(m[3]), +m[2], +m[1]] },
    { re: new RegExp('\\b(\\d{1,2})[-/ .]{0,2}(?:de )?' + MON + '(?:[-/ .,]{1,2}(?:de )?(\\d{4}|\\d{2})\\b(?![.,]\\d))?', 'i'),
      f: (m) => [m[3] ? yr(m[3]) : 0, MONTHS[m[2].toLowerCase().slice(0, 3)], +m[1]] },
    { re: /\b(\d{1,2})[\/-](\d{1,2})\b(?![\/\-.,]?\d)/, f: (m) => [0, +m[2], +m[1]] },
  ];

  function findDate(text) {
    let best = null;
    for (const { re, f } of DATE_RES) {
      const m = re.exec(text);
      if (!m) continue;
      let [y, mo, d] = f(m);
      if (mo > 12 && d <= 12) [mo, d] = [d, mo];
      if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) continue;
      if (y && (y < 1990 || y > 2100)) continue;
      if (!best || m.index < best.index) best = { index: m.index, end: m.index + m[0].length, y, m: mo, d };
    }
    return best;
  }

  const MONEY = /(?<![\w.,\/])(\(?[-+]?\$?\s?(?:\d{1,3}(?:[.,']\d{3})+(?:[.,]\d{1,2})?|\d+[.,]\d{2})\)?(?:-|\s?(?:CR|DB)\b)?|\$\s?\d+)(?![\w\/]|[.,]\d)/gi;

  function parseNumber(s) {
    let b = s.replace(/[^\d.,]/g, '');
    if (!b) return NaN;
    const ld = b.lastIndexOf('.'), lc = b.lastIndexOf(',');
    let dec = null;
    if (ld >= 0 && lc >= 0) dec = ld > lc ? '.' : ',';
    else {
      const sep = ld >= 0 ? '.' : lc >= 0 ? ',' : null;
      if (sep) {
        const parts = b.split(sep);
        if (parts.length === 2 && parts[1].length !== 3) dec = sep;
      }
    }
    if (dec) {
      const i = b.lastIndexOf(dec);
      b = b.slice(0, i).replace(/[.,]/g, '') + '.' + b.slice(i + 1);
    } else b = b.replace(/[.,]/g, '');
    return parseFloat(b);
  }

  function parseMoney(tok) {
    const t = tok.trim();
    return {
      value: parseNumber(t),
      neg: /^\(.*\)/.test(t) || /^[-(]*-/.test(t) || /\d-$/.test(t),
      cr: /CR$/i.test(t),
      db: /DB$/i.test(t),
    };
  }

  /* Agrupa los fragmentos de texto de pdf.js en líneas, conservando la posición horizontal. */
  function linesFromItems(items) {
    const its = items.filter((i) => i.str && i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
    const groups = [];
    for (const it of its) {
      const g = groups[groups.length - 1];
      if (g && Math.abs(g.y - it.y) <= 3) g.items.push(it);
      else groups.push({ y: it.y, items: [it] });
    }
    return groups.map((g) => {
      g.items.sort((a, b) => a.x - b.x);
      let text = '';
      const segs = [];
      let prevEnd = null;
      for (const it of g.items) {
        if (prevEnd !== null && it.x - prevEnd > 1 && !text.endsWith(' ')) text += ' ';
        segs.push({ start: text.length, len: it.str.length, x: it.x, w: it.w || 0 });
        text += it.str;
        prevEnd = it.x + (it.w || 0);
      }
      return { text, segs };
    });
  }

  function xAt(line, idx) {
    if (!line.segs) return null;
    let s = line.segs[0];
    for (const g of line.segs) if (g.start <= idx) s = g;
    const f = Math.min(1, Math.max(0, (idx - s.start) / (s.len || 1)));
    return s.x + s.w * f;
  }

  const RE_DEBIT = /\b(d[eé]bitos?|cargos?|retiros?|egresos?|salidas?)\b/i;
  const RE_CREDIT = /\b(cr[eé]ditos?|abonos?|dep[oó]sitos?|ingresos?|entradas?)\b/i;
  const RE_BAL = /\bsaldos?\b/i;
  const RE_INCOME = /\b(abono|n[oó]mina|salario|sueldo|dep[oó]sito|consignaci[oó]n|recibid[oa]|reintegro|devoluci[oó]n|rendimientos?|ingreso|deposit|payroll|salary|refund|intereses? (ganados|a favor|pagados))\b/i;
  const RE_SKIP = /^(saldo (anterior|inicial|final|actual|disponible)|total(es)?\b)/i;
  const RE_CARD = /tarjeta de cr[eé]dito|pago m[ií]nimo|cupo (total|disponible)|fecha l[ií]mite de pago/i;

  function iso(y, m, d) { return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }

  function parseLines(lines, opts) {
    opts = opts || {};
    const all = lines.map((l) => l.text).join('\n');
    const card = RE_CARD.test(all);
    const years = {};
    for (const m of all.matchAll(/\b(20\d{2})\b/g)) years[m[1]] = (years[m[1]] || 0) + 1;
    const defYear = +(Object.keys(years).sort((a, b) => years[b] - years[a])[0] || opts.defaultYear || new Date().getFullYear());

    let cols = null;
    const rows = [];
    for (const line of lines) {
      const text = line.text;
      const d = findDate(text);
      if (!d || d.index > 30) {
        const md = RE_DEBIT.exec(text), mc = RE_CREDIT.exec(text);
        MONEY.lastIndex = 0;
        if (md && mc && line.segs && !MONEY.test(text)) {
          const mb = RE_BAL.exec(text);
          cols = {
            debit: xAt(line, md.index + md[0].length),
            credit: xAt(line, mc.index + mc[0].length),
            balance: mb ? xAt(line, mb.index + mb[0].length) : null,
          };
        }
        continue;
      }
      let rest = text.slice(d.end);
      let off = d.end;
      const d2 = findDate(rest);
      if (d2 && d2.index <= 3) { off += d2.end; rest = rest.slice(d2.end); }
      const toks = [];
      MONEY.lastIndex = 0;
      let m;
      while ((m = MONEY.exec(rest))) {
        const pm = parseMoney(m[0]);
        if (!isNaN(pm.value)) toks.push(Object.assign(pm, { index: m.index, end: m.index + m[0].length, xr: xAt(line, off + m.index + m[0].length) }));
      }
      if (!toks.length) continue;
      let desc = rest.slice(0, toks[0].index).replace(/[\s|;:*-]+$/, '').replace(/^[\s|;:*-]+/, '').replace(/\s+/g, ' ');
      if (!desc) desc = (text.slice(0, d.index) + ' ' + rest.slice(toks[toks.length - 1].end)).trim().replace(/\s+/g, ' ');
      const row = { date: iso(d.y || defYear, d.m, d.d), desc: desc || '(sin descripción)', amount: null, balance: null, tok: null };

      if (cols && toks[0].xr != null) {
        for (const t of toks) {
          let bestK = null, bestD = Infinity;
          for (const k of ['debit', 'credit', 'balance']) {
            if (cols[k] == null) continue;
            const dist = Math.abs(cols[k] - t.xr);
            if (dist < bestD) { bestD = dist; bestK = k; }
          }
          if (bestK === 'debit' && row.amount === null) row.amount = -t.value;
          else if (bestK === 'credit' && row.amount === null) row.amount = t.value;
          else if (bestK === 'balance') row.balance = t.neg ? -t.value : t.value;
        }
        if (row.amount === 0 || row.amount === null) {
          // p. ej. columna débito "0,00" y crédito con valor
          const nz = toks.filter((t) => t.value !== 0);
          row.amount = null;
          for (const t of nz) {
            const dd = Math.abs(cols.debit - t.xr), dc = Math.abs(cols.credit - t.xr);
            const db = cols.balance == null ? Infinity : Math.abs(cols.balance - t.xr);
            if (Math.min(dd, dc) <= db) { row.amount = dd < dc ? -t.value : t.value; break; }
          }
        }
      }
      if (row.amount === null) {
        row.tok = toks[0];
        if (toks.length > 1) { const b = toks[toks.length - 1]; row.balance = b.neg ? -b.value : b.value; }
      }
      if (RE_SKIP.test(row.desc)) {
        row.skip = true;
        if (row.balance === null) { const b = toks[toks.length - 1]; row.balance = b.neg ? -b.value : b.value; }
      }
      rows.push(row);
    }

    const signedDoc = rows.some((r) => r.tok && (r.tok.neg || r.tok.db));
    rows.forEach((r, i) => {
      if (!r.tok || r.skip) return;
      const v = r.tok.value;
      let sign = 0;
      if (card) sign = r.tok.neg || r.tok.cr || /\b(pago|abono)\b/i.test(r.desc) ? 1 : -1;
      else {
        if (r.balance !== null) {
          for (const j of [i - 1, i + 1]) {
            const o = rows[j];
            if (!o || o.balance === null) continue;
            const delta = j < i ? r.balance - o.balance : null;
            if (delta !== null && Math.abs(Math.abs(delta) - v) < 0.011) { sign = delta >= 0 ? 1 : -1; break; }
          }
          if (!sign && rows[i + 1] && rows[i + 1].balance !== null && rows[i + 1].tok) {
            // orden descendente (más reciente primero)
            const delta = r.balance - rows[i + 1].balance;
            if (Math.abs(Math.abs(delta) - v) < 0.011) sign = delta >= 0 ? 1 : -1;
          }
        }
        if (!sign) {
          if (r.tok.neg || r.tok.db) sign = -1;
          else if (r.tok.cr || signedDoc) sign = 1;
          else sign = RE_INCOME.test(r.desc) ? 1 : -1;
        }
      }
      r.amount = sign * v;
    });

    return {
      card,
      rows: rows.filter((r) => !r.skip && r.amount).map((r) => ({ date: r.date, desc: r.desc, amount: Math.round(r.amount * 100) / 100 })),
    };
  }

  /* ---------- CSV ---------- */
  function splitCSV(line, delim) {
    const out = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === delim) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  }

  function parseCSV(text, opts) {
    opts = opts || {};
    const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!lines.length) return { card: false, rows: [] };
    const sample = lines.slice(0, 10).join('\n');
    const delim = [';', '\t', ',', '|'].map((d) => [d, sample.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const isNum = (s) => /\d/.test(s) && /^[-+$€\s\d.,()]+(CR|DB)?$/i.test(s);
    let col = null;
    const rows = [];
    const defYear = opts.defaultYear || new Date().getFullYear();
    for (const l of lines) {
      const f = splitCSV(l, delim);
      const di = f.findIndex((x) => { const d = findDate(x); return d && d.index <= 2; });
      if (di < 0) {
        const idx = (re) => f.findIndex((x) => re.test(x));
        const c = { debit: idx(RE_DEBIT), credit: idx(RE_CREDIT), amount: idx(/\b(valor|monto|importe|cantidad|amount)\b/i), desc: idx(/\b(descripci[oó]n|concepto|detalle|movimiento|referencia|description)\b/i) };
        if (c.debit >= 0 || c.amount >= 0 || c.desc >= 0) col = c;
        continue;
      }
      const d = findDate(f[di]);
      const num = (i) => (i >= 0 && f[i] && isNum(f[i]) ? parseMoney(f[i]) : null);
      let amount = null;
      if (col && col.debit >= 0 && col.credit >= 0) {
        const db = num(col.debit), cr = num(col.credit);
        if (db && db.value) amount = -db.value; else if (cr && cr.value) amount = cr.value;
      } else if (col && col.amount >= 0) {
        const a = num(col.amount);
        if (a) amount = (a.neg || a.db ? -1 : 1) * a.value;
      }
      if (amount === null) {
        const i = f.findIndex((x, k) => k !== di && isNum(x) && !findDate(x));
        const a = num(i);
        if (a) amount = (a.neg || a.db ? -1 : 1) * a.value;
      }
      if (!amount) continue;
      let desc = col && col.desc >= 0 ? f[col.desc] : '';
      if (!desc) desc = f.filter((x, k) => k !== di && x && !isNum(x) && !(findDate(x) && x.length <= 12)).sort((a, b) => b.length - a.length)[0] || '(sin descripción)';
      rows.push({ date: iso(d.y || defYear, d.m, d.d), desc: desc.replace(/\s+/g, ' '), amount: Math.round(amount * 100) / 100 });
    }
    return { card: false, rows };
  }

  const api = { findDate, parseNumber, parseMoney, linesFromItems, parseLines, parseCSV };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Parser = api;
})(typeof self !== 'undefined' ? self : this);
