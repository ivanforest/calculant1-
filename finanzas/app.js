/* Cobrador — app de finanzas personales. Todo se guarda en este dispositivo (localStorage). */
(function () {
  'use strict';
  const KEY = 'cobrador-v1';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const sum = (a, f) => a.reduce((t, x) => t + (f ? f(x) : x), 0);
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  /* ---------- Categorías ---------- */
  // g: need = necesidad, want = deseo, save = ahorro, income = ingreso, none = no cuenta
  const CATS = [
    { id: 'ingresos', n: 'Ingresos', g: 'income', k: ['nomina', 'salario', 'sueldo', 'honorarios', 'pension', 'rendimientos', 'dividendos', 'intereses ganados'] },
    { id: 'propias', n: 'Entre cuentas propias', g: 'none', k: ['traslado entre cuentas', 'entre cuentas propias', 'traspaso propio'] },
    { id: 'suscripciones', n: 'Suscripciones', g: 'want', k: ['netflix', 'spotify', 'disney', 'hbo', 'max', 'prime video', 'amazon prime', 'youtube', 'apple.com', 'icloud', 'google one', 'google storage', 'openai', 'chatgpt', 'microsoft', 'adobe', 'playstation', 'xbox', 'nintendo', 'gym', 'gimnasio', 'smartfit', 'bodytech', 'deezer', 'paramount', 'crunchyroll', 'dropbox', 'canva', 'suscripcion'] },
    { id: 'restaurantes', n: 'Restaurantes y domicilios', g: 'want', k: ['restaurante', 'rappi', 'ifood', 'uber eats', 'pedidosya', 'domicilios', 'mcdonald', 'burger', 'kfc', 'subway', 'pizza', 'cafe', 'cafeteria', 'starbucks', 'juan valdez', 'bar', 'cerveceria', 'heladeria', 'crepes', 'glovo', 'just eat', 'asadero', 'comidas'] },
    { id: 'vivienda', n: 'Vivienda', g: 'need', k: ['arriendo', 'alquiler', 'hipoteca', 'administracion', 'renta', 'condominio', 'comunidad'] },
    { id: 'servicios', n: 'Servicios públicos y telefonía', g: 'need', k: ['energia', 'luz', 'acueducto', 'agua', 'gas', 'internet', 'telefonia', 'telefono', 'claro', 'movistar', 'tigo', 'etb', 'epm', 'enel', 'vodafone', 'telcel', 'entel', 'celular', 'movil', 'electricidad'] },
    { id: 'mercado', n: 'Mercado', g: 'need', k: ['supermercado', 'mercado', 'exito', 'carulla', 'jumbo', 'olimpica', 'd1', 'ara', 'walmart', 'soriana', 'mercadona', 'carrefour', 'lidl', 'dia', 'makro', 'pricesmart', 'tottus', 'lider', 'coto', 'fruver', 'panaderia', 'carniceria', 'minimercado'] },
    { id: 'transporte', n: 'Transporte', g: 'need', k: ['uber', 'didi', 'cabify', 'taxi', 'gasolina', 'combustible', 'terpel', 'primax', 'texaco', 'shell', 'repsol', 'peaje', 'parqueadero', 'parking', 'metro', 'transmilenio', 'bus', 'pasaje', 'estacion de servicio', 'eds'] },
    { id: 'salud', n: 'Salud', g: 'need', k: ['farmacia', 'drogueria', 'eps', 'clinica', 'hospital', 'medico', 'medicina', 'odontologia', 'optica', 'laboratorio', 'cruz verde', 'farmatodo', 'seguro'] },
    { id: 'educacion', n: 'Educación', g: 'need', k: ['universidad', 'colegio', 'matricula', 'curso', 'udemy', 'platzi', 'libreria', 'escuela'] },
    { id: 'comisiones', n: 'Comisiones e impuestos', g: 'need', k: ['comision', 'cuota de manejo', '4x1000', 'gmf', 'iva', 'impuesto', 'retencion', 'mantenimiento'] },
    { id: 'deudas', n: 'Deudas y créditos', g: 'need', k: ['cuota', 'prestamo', 'credito', 'pago tarjeta', 'pago tc', 'leasing', 'intereses', 'financiacion'] },
    { id: 'entretenimiento', n: 'Entretenimiento', g: 'want', k: ['cine', 'cinemark', 'cinepolis', 'teatro', 'concierto', 'boleta', 'ticket', 'steam', 'juego', 'apuesta', 'betplay', 'loteria', 'casino'] },
    { id: 'viajes', n: 'Viajes', g: 'want', k: ['hotel', 'airbnb', 'booking', 'avianca', 'latam', 'iberia', 'vueling', 'ryanair', 'aerolinea', 'vuelo', 'despegar', 'expedia', 'viaje'] },
    { id: 'compras', n: 'Compras', g: 'want', k: ['amazon', 'mercadolibre', 'mercado libre', 'falabella', 'zara', 'ikea', 'homecenter', 'aliexpress', 'shein', 'temu', 'decathlon', 'adidas', 'nike', 'tienda', 'almacen', 'ripley', 'liverpool', 'el corte ingles'] },
    { id: 'ahorro', n: 'Ahorro e inversión', g: 'save', k: ['ahorro', 'inversion', 'cdt', 'fondo', 'fiducia', 'bolsillo', 'broker', 'plazo fijo', 'aporte voluntario'] },
    { id: 'efectivo', n: 'Retiros en efectivo', g: 'want', k: ['retiro', 'cajero', 'atm', 'avance'] },
    { id: 'transferencias', n: 'Transferencias', g: 'want', k: ['transferencia', 'transf', 'nequi', 'daviplata', 'bizum', 'pse', 'envio'] },
    { id: 'otros', n: 'Otros', g: 'want', k: [] },
  ];
  CATS.forEach((c) => { c.re = c.k.length ? new RegExp('\\b(' + c.k.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (k.length > 4 ? '' : '\\b')).join('|') + ')') : null; });
  const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));
  const GROUPS = { need: 'Necesidades', want: 'Deseos', save: 'Ahorro' };

  const merchant = (desc) => norm(desc).replace(/[^a-z ]+/g, ' ').split(/\s+/).filter((w) => w.length > 1).slice(0, 3).join(' ') || norm(desc);

  function categorize(desc, amount) {
    const r = state.rules[merchant(desc)];
    if (r && CAT[r]) return r;
    const n = norm(desc);
    for (const c of CATS) {
      if (!c.re || !c.re.test(n)) continue;
      if (c.g === 'income' && amount < 0) continue;
      return c.id;
    }
    return amount > 0 ? 'ingresos' : 'otros';
  }

  /* ---------- Estado ---------- */
  const blank = () => ({ tx: [], debts: [], goals: [], rules: {}, settings: { symbol: '$', need: 50, want: 30, save: 20, extra: 0, method: 'avalancha', hormiga: null } });
  let state = blank();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw) state = Object.assign(blank(), raw, { settings: Object.assign(blank().settings, raw.settings) });
  } catch (e) { /* datos ilegibles: se empieza de cero */ }
  let saveFailed = false;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false; }
    catch (e) { saveFailed = true; }
  }

  let tab = 'cobrador';
  let month = null;      // 'YYYY-MM'
  let pending = null;    // importación en revisión
  let filter = { q: '', cat: '' };

  /* ---------- Formato ---------- */
  const hasCents = () => state.tx.concat(pending ? pending.rows : []).some((t) => Math.abs(t.amount % 1) > 0.001);
  function money(v, forceSign) {
    const d = hasCents() ? 2 : 0;
    const s = Math.abs(v).toLocaleString('es', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
    return (v < 0 ? '−' : forceSign && v > 0 ? '+' : '') + state.settings.symbol + s;
  }
  const pct = (v) => (isFinite(v) ? Math.round(v) + '%' : '—');
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const monthName = (ym) => MES[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4);
  const fdate = (iso) => iso.slice(8) + ' ' + MES[+iso.slice(5, 7) - 1];
  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ---------- Cálculos ---------- */
  const months = () => [...new Set(state.tx.map((t) => t.date.slice(0, 7)))].sort();
  const counted = (t) => CAT[t.cat] ? CAT[t.cat].g !== 'none' : true;

  function summary(ym) {
    const tx = state.tx.filter((t) => t.date.startsWith(ym) && counted(t));
    const income = sum(tx.filter((t) => t.amount > 0), (t) => t.amount);
    const byCat = {}, byGroup = { need: 0, want: 0, save: 0 };
    for (const t of tx) {
      if (t.amount >= 0) continue;
      byCat[t.cat] = (byCat[t.cat] || 0) - t.amount;
      byGroup[(CAT[t.cat] || CAT.otros).g] -= t.amount;
    }
    const spent = byGroup.need + byGroup.want;      // lo ahorrado/invertido no es gasto
    const saved = income - spent;                    // ahorro real = lo que no se gastó
    return { income, spent, saved, byCat, byGroup, rate: income ? (saved / income) * 100 : NaN, n: tx.length };
  }

  function hormigaThreshold() {
    if (state.settings.hormiga) return +state.settings.hormiga;
    const ms = months();
    const inc = ms.length ? sum(ms, (m) => summary(m).income) / ms.length : 0;
    if (inc) return inc * 0.005;
    const ex = state.tx.filter((t) => t.amount < 0).map((t) => -t.amount).sort((a, b) => a - b);
    return ex.length ? ex[Math.floor(ex.length / 2)] : 0;
  }

  function hormiga() {
    const ex = state.tx.filter((t) => t.amount < 0 && counted(t) && (CAT[t.cat] || {}).g !== 'save');
    const span = Math.max(1, months().length);
    const groups = {};
    for (const t of ex) (groups[merchant(t.desc)] = groups[merchant(t.desc)] || []).push(t);
    const recurring = [], small = [];
    const th = hormigaThreshold();
    for (const [k, list] of Object.entries(groups)) {
      const amts = list.map((t) => -t.amount).sort((a, b) => a - b);
      const med = amts[Math.floor(amts.length / 2)];
      const ms = new Set(list.map((t) => t.date.slice(0, 7)));
      const stable = amts[amts.length - 1] - amts[0] <= med * 0.15;
      const name = list[list.length - 1].desc;
      if (ms.size >= 2 && stable && list.length <= ms.size + 1) {
        recurring.push({ k, name, monthly: med, annual: med * 12, n: list.length, cat: list[0].cat, last: list.map((t) => t.date).sort().pop() });
        continue;
      }
      const sm = list.filter((t) => -t.amount <= th);
      if (sm.length >= 3) {
        const total = sum(sm, (t) => -t.amount);
        small.push({ k, name, n: sm.length, total, annual: (total / span) * 12, cat: list[0].cat });
      }
    }
    recurring.sort((a, b) => b.annual - a.annual);
    small.sort((a, b) => b.annual - a.annual);
    return { recurring, small, th };
  }

  function simulate(debts, extra, method) {
    const ds = debts.filter((d) => d.balance > 0).map((d) => ({ name: d.name, bal: +d.balance, rate: +d.rate || 0, min: +d.min || 0 }));
    const budget = sum(ds, (d) => d.min) + (+extra || 0);
    let m = 0, interest = 0;
    const order = [];
    while (ds.some((d) => d.bal > 0.005) && m < 600) {
      m++;
      let avail = budget;
      for (const d of ds) { if (d.bal <= 0) continue; const i = (d.bal * d.rate) / 1200; d.bal += i; interest += i; }
      for (const d of ds) { if (d.bal <= 0) continue; const p = Math.min(d.min, d.bal, avail); d.bal -= p; avail -= p; }
      const act = ds.filter((d) => d.bal > 0.005).sort(method === 'bola' ? (a, b) => a.bal - b.bal : (a, b) => b.rate - a.rate || a.bal - b.bal);
      for (const d of act) { if (avail <= 0) break; const p = Math.min(avail, d.bal); d.bal -= p; avail -= p; }
      for (const d of ds) if (d.bal <= 0.005 && !d.done) { d.done = true; d.bal = 0; order.push({ name: d.name, month: m }); }
    }
    return { months: m, interest, order, never: m >= 600 };
  }

  function dueInfo(d) {
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const ym = todayISO().slice(0, 7);
    const paid = d.paidMonth === ym;
    const mk = (y, mo) => new Date(y, mo, Math.min(+d.dueDay || 1, new Date(y, mo + 1, 0).getDate()));
    let due = mk(now.getFullYear(), now.getMonth());
    if (paid) due = mk(now.getFullYear(), now.getMonth() + 1);
    const days = Math.round((due - now) / 864e5);
    return { due, days, paid };
  }
  const afterMonths = (n) => { const d = new Date(); d.setMonth(d.getMonth() + n); return MES[d.getMonth()] + ' ' + d.getFullYear(); };

  /* ---------- El cobrador: avisos ---------- */
  function alerts(ym) {
    const out = [];
    const add = (type, title, text) => out.push({ type, title, text });
    for (const d of state.debts) {
      if (!(d.balance > 0) || !d.dueDay) continue;
      const i = dueInfo(d);
      if (i.paid) continue;
      if (i.days < 0) add('bad', `${d.name}: pago vencido hace ${-i.days} día${i.days === -1 ? '' : 's'}`, `Paga al menos ${money(+d.min || 0)} cuanto antes para evitar intereses de mora.`);
      else if (i.days <= 7) add('warn', `${d.name}: vence ${i.days === 0 ? 'hoy' : 'en ' + i.days + ' día' + (i.days === 1 ? '' : 's')}`, `Pago mínimo ${money(+d.min || 0)}. Saldo ${money(+d.balance)}.`);
    }
    if (!ym) return out;
    const s = summary(ym), st = state.settings;
    if (!s.n) return out;
    if (s.income && s.saved < 0) add('bad', `Gastaste ${money(-s.saved)} más de lo que ingresó`, `En ${monthName(ym)} los gastos superaron los ingresos. Ese hueco se cubre con ahorros o con deuda.`);
    if (s.income) {
      const w = (s.byGroup.want / s.income) * 100, n = (s.byGroup.need / s.income) * 100;
      if (w > st.want + 2) add('warn', `Deseos en ${pct(w)} de tus ingresos (meta ${st.want}%)`, `Para cumplir tu estrategia tendrías que recortar ${money(s.byGroup.want - (s.income * st.want) / 100)} al mes.`);
      if (n > st.need + 2) add('warn', `Necesidades en ${pct(n)} de tus ingresos (meta ${st.need}%)`, `Estás ${money(s.byGroup.need - (s.income * st.need) / 100)} por encima. Revisa vivienda, servicios y deudas: son los gastos fijos que más pesan.`);
      if (s.saved >= 0 && s.rate < st.save - 2) add('warn', `Ahorraste ${pct(s.rate)} (meta ${st.save}%)`, `Te faltaron ${money((s.income * st.save) / 100 - s.saved)} para llegar a la meta.`);
      if (s.rate >= st.save) add('ok', `Meta de ahorro cumplida: ${pct(s.rate)}`, `Te quedaron ${money(s.saved)} libres en ${monthName(ym)}.`);
    }
    const ms = months(), prev = ms[ms.indexOf(ym) - 1];
    if (prev) {
      const p = summary(prev);
      const ups = Object.entries(s.byCat).map(([c, v]) => ({ c, v, d: v - (p.byCat[c] || 0), p: p.byCat[c] || 0 }))
        .filter((x) => x.p > 0 && x.d > x.p * 0.25 && x.d > s.spent * 0.03).sort((a, b) => b.d - a.d).slice(0, 2);
      for (const u of ups) add('info', `${(CAT[u.c] || CAT.otros).n}: +${pct((u.d / u.p) * 100)} frente a ${monthName(prev)}`, `Pasó de ${money(u.p)} a ${money(u.v)} (${money(u.d)} más).`);
    }
    const h = hormiga();
    if (h.recurring.length) add('info', `${h.recurring.length} cargo${h.recurring.length === 1 ? '' : 's'} fijo${h.recurring.length === 1 ? '' : 's'} cada mes: ${money(sum(h.recurring, (r) => r.monthly))}`, `Son ${money(sum(h.recurring, (r) => r.annual))} al año entre gastos fijos y suscripciones. Revisa en “Gastos hormiga” cuáles puedes bajar o cancelar.`);
    if (h.small[0]) add('info', `Gasto hormiga: ${h.small[0].name}`, `${h.small[0].n} compras pequeñas que suman ${money(h.small[0].total)}; a este ritmo, ${money(h.small[0].annual)} al año.`);
    const active = state.debts.filter((d) => d.balance > 0);
    if (active.length) {
      const sim = simulate(active, st.extra, st.method);
      if (sim.never) add('bad', 'Tus pagos no alcanzan a cubrir los intereses', 'Con los pagos mínimos actuales la deuda no baja. Necesitas aumentar el pago mensual o renegociar la tasa.');
      else add('info', `Libre de deudas en ${sim.months} meses (${afterMonths(sim.months)})`, `Siguiendo el método ${st.method === 'bola' ? 'bola de nieve' : 'avalancha'} pagarás ${money(sim.interest)} en intereses.`);
    }
    return out;
  }

  /* ---------- Vistas ---------- */
  const TABS = [['cobrador', 'Cobrador'], ['movs', 'Movimientos'], ['deudas', 'Deudas'], ['estrategia', 'Estrategia'], ['hormiga', 'Gastos hormiga'], ['datos', 'Datos']];
  const alertHTML = (a) => `<div class="alert ${a.type}"><div><b>${esc(a.title)}</b><span class="small">${esc(a.text)}</span></div></div>`;
  const bar = (label, value, max, cls, right, mark) => `<div class="bar"><span>${esc(label)}</span><div class="track"><div class="fill ${cls || ''}" style="width:${max ? Math.min(100, (value / max) * 100) : 0}%"></div>${mark != null ? `<div class="mark" style="left:${Math.min(100, mark)}%"></div>` : ''}</div><span class="num">${right}</span></div>`;
  const catOptions = (sel) => CATS.map((c) => `<option value="${c.id}"${c.id === sel ? ' selected' : ''}>${esc(c.n)}</option>`).join('');
  const empty = () => `<div class="card"><h2>Empieza cargando un extracto</h2><p class="muted">Sube los extractos de tu banco (PDF o CSV) y el cobrador armará tus informes, detectará gastos hormiga y te dirá cómo vas con tu estrategia.</p><button class="btn primary" data-act="import">Cargar extractos</button></div>`;

  function viewCobrador() {
    const al = alerts(month);
    if (!state.tx.length) return (al.length ? `<div class="card"><h2>Avisos</h2>${al.map(alertHTML).join('')}</div>` : '') + empty();
    const s = summary(month);
    const cats = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]);
    const maxCat = cats.length ? cats[0][1] : 0;
    const ms = months().slice(-6).map((m) => [m, summary(m)]);
    const maxT = Math.max(1, ...ms.map(([, x]) => Math.max(x.income, x.spent)));
    return `
    <div class="card"><div class="row" style="justify-content:space-between"><h2>Informe de ${monthName(month)}</h2><button class="btn mini" data-act="print">Imprimir / PDF</button></div>
      <div class="grid kpis">
        <div class="kpi"><span class="small">Ingresos</span><b class="pos">${money(s.income)}</b></div>
        <div class="kpi"><span class="small">Gastos</span><b class="neg">${money(s.spent)}</b></div>
        <div class="kpi"><span class="small">Te quedó</span><b class="${s.saved < 0 ? 'neg' : 'pos'}">${money(s.saved)}</b></div>
        <div class="kpi"><span class="small">Tasa de ahorro</span><b>${pct(s.rate)}</b></div>
      </div>
    </div>
    <div class="card"><h2>Lo que te dice el cobrador</h2>${al.length ? al.map(alertHTML).join('') : '<p class="muted">Sin avisos para este mes.</p>'}</div>
    <div class="card"><h2>En qué se fue el dinero</h2>${cats.length ? cats.map(([c, v]) => bar((CAT[c] || CAT.otros).n, v, maxCat, (CAT[c] || CAT.otros).g === 'save' ? 'g' : '', `${money(v)} · ${pct((v / (s.spent + s.byGroup.save)) * 100)}`)).join('') : '<p class="muted">Sin gastos este mes.</p>'}</div>
    <div class="card"><h2>Últimos meses</h2>
      <div class="trend">${ms.map(([m, x]) => `<div class="m"><div class="cols"><i style="height:${(x.income / maxT) * 100}%;background:var(--accent)" title="Ingresos ${money(x.income)}"></i><i style="height:${(x.spent / maxT) * 100}%;background:var(--bad)" title="Gastos ${money(x.spent)}"></i></div><span class="small">${monthName(m).slice(0, 3)}</span></div>`).join('')}</div>
      <div class="small" style="margin-top:8px"><span class="pos">■</span> Ingresos &nbsp; <span class="neg">■</span> Gastos</div>
      <div class="scroll"><table style="margin-top:8px"><tr><th>Mes</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Te quedó</th><th class="num">Ahorro</th></tr>
      ${ms.map(([m, x]) => `<tr><td>${monthName(m)}</td><td class="num">${money(x.income)}</td><td class="num">${money(x.spent)}</td><td class="num ${x.saved < 0 ? 'neg' : 'pos'}">${money(x.saved)}</td><td class="num">${pct(x.rate)}</td></tr>`).join('')}</table></div>
    </div>`;
  }

  function viewPending() {
    const p = pending;
    return `<div class="card"><h2>Revisa lo que encontré</h2>
      ${p.errors.map((e) => alertHTML({ type: 'bad', title: e.file, text: e.msg })).join('')}
      <p class="muted">${p.rows.length} movimientos detectados${p.card ? ' · parece un extracto de <b>tarjeta de crédito</b> (las compras cuentan como gasto y los pagos a la tarjeta no se cuentan como ingreso)' : ''}. Verifica que los signos estén bien: <span class="neg">rojo = gasto</span>, <span class="pos">verde = ingreso</span>.${p.dups ? ` Se omitieron ${p.dups} que ya estaban cargados.` : ''}</p>
      <div class="row" style="margin-bottom:10px"><button class="btn primary" data-act="p-save"${p.rows.length ? '' : ' disabled'}>Guardar ${p.rows.filter((r) => r.on).length} movimientos</button><button class="btn" data-act="p-flip">Invertir todos los signos</button><button class="btn" data-act="p-cancel">Cancelar</button></div>
      <div class="scroll"><table><tr><th></th><th>Fecha</th><th>Descripción</th><th>Categoría</th><th class="num">Valor</th><th></th></tr>
      ${p.rows.map((r, i) => `<tr><td><input type="checkbox" data-ch="p-on" data-i="${i}"${r.on ? ' checked' : ''} aria-label="Incluir"></td><td>${r.date}</td><td>${esc(r.desc)}</td><td><select data-ch="p-cat" data-i="${i}">${catOptions(r.cat)}</select></td><td class="num ${r.amount < 0 ? 'neg' : 'pos'}">${money(r.amount, true)}</td><td><button class="btn mini" data-act="p-sign" data-i="${i}" title="Cambiar signo">±</button></td></tr>`).join('')}</table></div>
      <details style="margin-top:12px"><summary class="small">Ver el texto leído del archivo (útil si faltan movimientos)</summary><pre>${esc(p.raw.slice(0, 20000))}</pre></details>
    </div>`;
  }

  function viewMovs() {
    if (pending) return viewPending();
    const q = norm(filter.q);
    const list = state.tx.filter((t) => t.date.startsWith(month || '') && (!filter.cat || t.cat === filter.cat) && (!q || norm(t.desc).includes(q))).sort((a, b) => b.date.localeCompare(a.date));
    return `
    <div class="card"><h2>Cargar extractos</h2>
      <div class="drop" id="drop"><p>Arrastra aquí tus extractos en <b>PDF</b> (o CSV) o</p><button class="btn primary" data-act="import">Elegir archivos</button>
      <p class="small" style="margin-top:10px">Se leen en tu dispositivo; no se envían a ningún servidor. Si el PDF tiene clave, te la pediré. Los PDF escaneados (imágenes) no se pueden leer.</p></div>
      <details style="margin-top:10px"><summary class="small">Agregar un movimiento a mano</summary>
        <div class="grid grid-3" style="margin-top:10px"><div><label>Fecha</label><input type="date" id="m-date" value="${todayISO()}"></div><div><label>Descripción</label><input id="m-desc"></div><div><label>Valor (negativo = gasto)</label><input id="m-amount" inputmode="decimal" placeholder="-45000"></div></div>
        <button class="btn" style="margin-top:10px" data-act="m-add">Agregar</button></details>
    </div>
    <div class="card"><h2>Movimientos${month ? ' de ' + monthName(month) : ''}</h2>
      <div class="grid grid-2" style="margin-bottom:10px"><input id="f-q" placeholder="Buscar…" value="${esc(filter.q)}" data-ch="f-q"><select data-ch="f-cat"><option value="">Todas las categorías</option>${catOptions(filter.cat)}</select></div>
      ${list.length ? `<p class="small">${list.length} movimientos · total ${money(sum(list, (t) => t.amount), true)}. Al cambiar una categoría, se aplica a todos los movimientos del mismo comercio y se recuerda.</p>
      <div class="scroll"><table><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th class="num">Valor</th><th></th></tr>
      ${list.map((t) => `<tr><td style="white-space:nowrap">${fdate(t.date)}</td><td>${esc(t.desc)}</td><td><select data-ch="t-cat" data-id="${t.id}">${catOptions(t.cat)}</select></td><td class="num ${t.amount < 0 ? 'neg' : 'pos'}">${money(t.amount, true)}</td><td><button class="btn mini" data-act="t-del" data-id="${t.id}" title="Eliminar">✕</button></td></tr>`).join('')}</table></div>` : '<p class="muted">No hay movimientos con ese filtro.</p>'}
    </div>`;
  }

  function viewDeudas() {
    const st = state.settings;
    const active = state.debts.filter((d) => d.balance > 0);
    let plan = '';
    if (active.length) {
      const a = simulate(active, st.extra, 'avalancha'), b = simulate(active, st.extra, 'bola'), base = simulate(active, 0, st.method);
      const cur = st.method === 'bola' ? b : a;
      const line = (name, s, id) => `<tr><td><label style="margin:0;color:var(--text)"><input type="radio" name="method" data-ch="method" value="${id}"${st.method === id ? ' checked' : ''}> ${name}</label></td><td class="num">${s.never ? 'nunca' : s.months + ' meses'}</td><td class="num">${s.never ? '—' : money(s.interest)}</td></tr>`;
      plan = `<div class="card"><h2>Plan para salir de deudas</h2>
        <div class="grid grid-2"><div><label>Pago extra mensual (además de los mínimos)</label><input id="extra" inputmode="decimal" value="${st.extra || ''}" placeholder="0" data-ch="extra"></div>
        <div class="kpi"><span class="small">Total que debes</span><b class="neg">${money(sum(active, (d) => +d.balance))}</b></div></div>
        <div class="scroll"><table style="margin-top:10px"><tr><th>Método</th><th class="num">Tiempo</th><th class="num">Intereses</th></tr>
        ${line('Avalancha (primero la tasa más alta)', a, 'avalancha')}${line('Bola de nieve (primero la más pequeña)', b, 'bola')}</table></div>
        ${cur.never ? alertHTML({ type: 'bad', title: 'Los pagos no cubren los intereses', text: 'Sube el pago extra o renegocia la tasa: con los mínimos actuales la deuda no baja.' }) :
          `<h3>Orden de ataque</h3><p class="small">Paga el mínimo en todas y pon todo el extra en la primera de la lista; cuando la liquides, su cuota pasa a la siguiente.</p>
          ${cur.order.map((o, i) => `<div class="bar"><span>${i + 1}. ${esc(o.name)}</span><div class="track"><div class="fill g" style="width:${(o.month / cur.months) * 100}%"></div></div><span class="num">${afterMonths(o.month)}</span></div>`).join('')}
          ${+st.extra > 0 && !base.never ? `<p class="small">Con el pago extra terminas ${base.months - cur.months} meses antes y ahorras ${money(base.interest - cur.interest)} en intereses.</p>` : ''}
          ${!a.never && !b.never && Math.abs(a.interest - b.interest) > 1 ? `<p class="small">La avalancha te ahorra ${money(b.interest - a.interest)} frente a la bola de nieve; la bola de nieve da victorias más rápidas.</p>` : ''}`}
      </div>`;
    }
    return `
    <div class="card"><h2>Deudas y pagos</h2>
      ${state.debts.length ? `<div class="scroll"><table><tr><th>Deuda</th><th class="num">Saldo</th><th class="num">Tasa anual</th><th class="num">Mínimo</th><th>Próximo pago</th><th></th></tr>
      ${state.debts.map((d) => { const i = dueInfo(d); const cls = d.balance <= 0 ? 'pos' : i.days < 0 ? 'neg' : ''; return `<tr><td>${esc(d.name)}</td><td class="num">${money(+d.balance)}</td><td class="num">${(+d.rate || 0).toLocaleString('es')}%</td><td class="num">${money(+d.min || 0)}</td><td class="${cls}">${d.balance <= 0 ? 'Pagada ✓' : !d.dueDay ? '—' : i.days < 0 ? 'Vencido hace ' + -i.days + ' d' : (i.paid ? 'Pagado · siguiente ' : '') + i.due.getDate() + ' ' + MES[i.due.getMonth()] + (i.paid ? '' : ' (' + i.days + ' d)')}</td><td style="white-space:nowrap"><button class="btn mini" data-act="d-pay" data-id="${d.id}">Registrar pago</button> <button class="btn mini" data-act="d-del" data-id="${d.id}" title="Eliminar">✕</button></td></tr>`; }).join('')}</table></div>` : '<p class="muted">Anota tus tarjetas, préstamos y créditos para que el cobrador te avise de los vencimientos y calcule el plan de pago.</p>'}
      <h3>Agregar deuda</h3>
      <div class="grid grid-3"><div><label>Nombre</label><input id="d-name" placeholder="Tarjeta Visa"></div><div><label>Saldo actual</label><input id="d-balance" inputmode="decimal"></div><div><label>Tasa de interés anual (%)</label><input id="d-rate" inputmode="decimal" placeholder="28"></div>
      <div><label>Pago mínimo mensual</label><input id="d-min" inputmode="decimal"></div><div><label>Día de pago (1–31)</label><input id="d-day" inputmode="numeric" placeholder="15"></div><div style="align-self:end"><button class="btn primary" data-act="d-add" style="width:100%">Agregar</button></div></div>
    </div>${plan}`;
  }

  function viewEstrategia() {
    const st = state.settings;
    const s = month ? summary(month) : null;
    let body = '<p class="muted">Carga extractos para medir tu cumplimiento.</p>';
    if (s && s.income) {
      const row = (g, actual, target, lowerIsBetter) => {
        const p = (actual / s.income) * 100;
        const ok = lowerIsBetter ? p <= target + 2 : p >= target - 2;
        return bar(GROUPS[g], Math.max(0, p), 100, ok ? 'g' : 'r', `${pct(p)} de ${target}% · ${money(actual)}`, target);
      };
      body = `<p class="small">${monthName(month)} · ingresos ${money(s.income)}. La línea blanca marca tu meta.</p>
        ${row('need', s.byGroup.need, st.need, true)}${row('want', s.byGroup.want, st.want, true)}${row('save', s.saved, st.save, false)}
        <p class="small">“Ahorro” es lo que no gastaste (ingresos − necesidades − deseos), incluido lo que moviste a ahorro o inversión (${money(s.byGroup.save)}).</p>
        <h3>Seguimiento mes a mes</h3><div class="scroll"><table><tr><th>Mes</th><th class="num">Necesidades</th><th class="num">Deseos</th><th class="num">Ahorro</th><th>Cumple</th></tr>
        ${months().slice(-6).map((m) => { const x = summary(m); if (!x.income) return `<tr><td>${monthName(m)}</td><td colspan="4" class="muted">sin ingresos registrados</td></tr>`; const n = (x.byGroup.need / x.income) * 100, w = (x.byGroup.want / x.income) * 100; const ok = n <= st.need + 2 && w <= st.want + 2 && x.rate >= st.save - 2; return `<tr><td>${monthName(m)}</td><td class="num ${n > st.need + 2 ? 'neg' : ''}">${pct(n)}</td><td class="num ${w > st.want + 2 ? 'neg' : ''}">${pct(w)}</td><td class="num ${x.rate < st.save - 2 ? 'neg' : 'pos'}">${pct(x.rate)}</td><td>${ok ? '<span class="pos">Sí ✓</span>' : '<span class="neg">No</span>'}</td></tr>`; }).join('')}</table></div>`;
    } else if (s && s.n) body = '<p class="muted">Este mes no tiene ingresos registrados, así que no se puede medir la regla.</p>';
    const tot = +st.need + +st.want + +st.save;
    return `
    <div class="card"><h2>Tu estrategia: regla ${st.need}/${st.want}/${st.save}</h2>
      <p class="small">Reparte tus ingresos entre necesidades, deseos y ahorro. Ajusta los porcentajes a tu realidad.</p>
      <div class="grid grid-3"><div><label>Necesidades %</label><input inputmode="numeric" value="${st.need}" data-ch="s-need"></div><div><label>Deseos %</label><input inputmode="numeric" value="${st.want}" data-ch="s-want"></div><div><label>Ahorro %</label><input inputmode="numeric" value="${st.save}" data-ch="s-save"></div></div>
      ${tot !== 100 ? `<p class="neg small">Los porcentajes suman ${tot}%; deberían sumar 100%.</p>` : ''}
      <div style="margin-top:14px">${body}</div>
    </div>
    <div class="card"><h2>Metas de ahorro</h2>
      ${state.goals.length ? state.goals.map((g) => { const left = Math.max(0, g.target - g.saved); let need = ''; if (g.deadline && left > 0) { const n = Math.max(1, (new Date(g.deadline + '-01').getFullYear() - new Date().getFullYear()) * 12 + new Date(g.deadline + '-01').getMonth() - new Date().getMonth()); need = ` · ahorra ${money(left / n)} al mes para llegar en ${monthName(g.deadline)}`; } return `<div style="margin-bottom:12px">${bar(g.name, g.saved, g.target, 'g', `${money(g.saved)} de ${money(g.target)}`)}<div class="row small"><span>${left > 0 ? 'Faltan ' + money(left) + need : '¡Meta cumplida! ✓'}</span><button class="btn mini" data-act="g-add" data-id="${g.id}">Aportar</button><button class="btn mini" data-act="g-del" data-id="${g.id}" title="Eliminar">✕</button></div></div>`; }).join('') : '<p class="muted">Define para qué ahorras: fondo de emergencia, viaje, cuota inicial…</p>'}
      <div class="grid grid-3"><div><label>Meta</label><input id="g-name" placeholder="Fondo de emergencia"></div><div><label>Monto objetivo</label><input id="g-target" inputmode="decimal"></div><div><label>Fecha objetivo (opcional)</label><input id="g-deadline" type="month"></div></div>
      <button class="btn primary" style="margin-top:10px" data-act="g-new">Crear meta</button>
    </div>`;
  }

  function viewHormiga() {
    if (!state.tx.length) return empty();
    const h = hormiga();
    return `
    <div class="card"><h2>Cargos recurrentes y suscripciones</h2>
      ${h.recurring.length ? `<p class="small">Cobros que se repiten cada mes por un valor parecido. Total: <b>${money(sum(h.recurring, (r) => r.monthly))} al mes</b> · ${money(sum(h.recurring, (r) => r.annual))} al año.</p>
      <div class="scroll"><table><tr><th>Cargo</th><th>Categoría</th><th>Último</th><th class="num">Al mes</th><th class="num">Al año</th></tr>
      ${h.recurring.map((r) => `<tr><td>${esc(r.name)}</td><td><span class="pill">${esc((CAT[r.cat] || CAT.otros).n)}</span></td><td>${fdate(r.last)}</td><td class="num">${money(r.monthly)}</td><td class="num">${money(r.annual)}</td></tr>`).join('')}</table></div>` : '<p class="muted">Aún no detecto cargos recurrentes. Hacen falta al menos dos meses de extractos.</p>'}
    </div>
    <div class="card"><h2>Gastos hormiga</h2>
      <div class="grid grid-2"><p class="small">Compras pequeñas y repetidas (3 o más veces) en el mismo comercio. Parecen poco, pero suman.</p>
      <div><label>Considerar “pequeño” hasta</label><input inputmode="decimal" value="${Math.round(h.th)}" data-ch="h-th"></div></div>
      ${h.small.length ? `<div class="scroll"><table><tr><th>Comercio</th><th class="num">Veces</th><th class="num">Total</th><th class="num">Proyección anual</th></tr>
      ${h.small.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${r.n}</td><td class="num">${money(r.total)}</td><td class="num neg">${money(r.annual)}</td></tr>`).join('')}</table></div>
      <p class="small">En total, tus gastos hormiga proyectan <b>${money(sum(h.small, (r) => r.annual))} al año</b>.</p>` : '<p class="muted">No encontré gastos hormiga con ese umbral.</p>'}
    </div>`;
  }

  function viewDatos() {
    return `
    <div class="card"><h2>Tus datos</h2>
      <p class="small">${state.tx.length} movimientos, ${state.debts.length} deudas y ${state.goals.length} metas guardados solo en este navegador. Haz una copia de seguridad de vez en cuando: si borras los datos del navegador, se pierden.</p>
      <div class="row"><button class="btn" data-act="export">Descargar copia de seguridad</button><button class="btn" data-act="restore">Restaurar copia</button><button class="btn danger" data-act="wipe">Borrar todo</button></div>
      <h3>Moneda</h3><div class="grid grid-2"><div><label>Símbolo</label><input value="${esc(state.settings.symbol)}" data-ch="symbol" maxlength="4"></div></div>
    </div>
    <div class="card"><h2>Cómo leer los informes</h2>
      <p class="small">• Los movimientos en “Entre cuentas propias” no cuentan como ingreso ni gasto. Úsala para traslados entre tus cuentas y, si cargas también el extracto de la tarjeta, para el pago de la tarjeta desde tu cuenta (así las compras no se cuentan dos veces).<br>• El lector de PDF es automático y cada banco tiene su formato: revisa siempre los signos y valores antes de guardar.<br>• Esta app organiza tu información y aplica reglas conocidas (50/30/20, avalancha, bola de nieve); no es asesoría financiera profesional.</p>
    </div>`;
  }

  const VIEWS = { cobrador: viewCobrador, movs: viewMovs, deudas: viewDeudas, estrategia: viewEstrategia, hormiga: viewHormiga, datos: viewDatos };

  function render() {
    const ms = months();
    if (!month || !ms.includes(month)) month = ms[ms.length - 1] || null;
    $('#month').innerHTML = ms.slice().reverse().map((m) => `<option value="${m}"${m === month ? ' selected' : ''}>${monthName(m)}</option>`).join('');
    $('#month').classList.toggle('hide', !ms.length);
    $('#nav').innerHTML = TABS.map(([id, n]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${n}</button>`).join('');
    $('#view').innerHTML = (saveFailed ? alertHTML({ type: 'bad', title: 'No se pudo guardar', text: 'El navegador no permitió guardar los datos (almacenamiento lleno o bloqueado). Descarga una copia de seguridad en “Datos”.' }) : '') + VIEWS[tab]();
  }

  /* ---------- Importación ---------- */
  async function readPDF(file) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const task = pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    task.onPassword = (cb, reason) => {
      const pw = prompt(reason === 2 ? 'Clave incorrecta. Escribe la clave del PDF:' : `“${file.name}” está protegido. Escribe la clave del PDF:`);
      if (pw === null) task.destroy(); else cb(pw);
    };
    const pdf = await task.promise;
    let lines = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      lines = lines.concat(Parser.linesFromItems(tc.items.map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width }))));
    }
    return lines;
  }

  const txKey = (t) => t.date + '|' + t.amount.toFixed(2) + '|' + norm(t.desc);

  async function importFiles(files) {
    const p = { rows: [], errors: [], raw: '', card: false, dups: 0 };
    $('#view').innerHTML = '<div class="card"><p>Leyendo extractos…</p></div>';
    for (const f of files) {
      try {
        let res, text;
        if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
          const lines = await readPDF(f);
          text = lines.map((l) => l.text).join('\n');
          res = Parser.parseLines(lines);
          if (!text.trim()) throw new Error('El PDF no contiene texto: parece escaneado (una imagen). Descarga el extracto digital desde la web de tu banco, o en CSV/Excel.');
        } else {
          text = await f.text();
          res = Parser.parseCSV(text);
          if (!res.rows.length) res = Parser.parseLines(text.split(/\r?\n/).map((t) => ({ text: t })));
        }
        p.raw += `── ${f.name} ──\n${text}\n\n`;
        if (!res.rows.length) p.errors.push({ file: f.name, msg: 'No reconocí movimientos en este archivo. Abre “Ver el texto leído” para comprobar qué se leyó.' });
        p.card = p.card || res.card;
        for (const r of res.rows) {
          const cat = res.card && r.amount > 0 ? 'propias' : categorize(r.desc, r.amount);
          p.rows.push(Object.assign(r, { cat, on: true, src: f.name }));
        }
      } catch (e) {
        p.errors.push({ file: f.name, msg: e && e.name === 'PasswordException' ? 'No se pudo abrir: falta la clave.' : (e && e.message) || 'No se pudo leer el archivo.' });
      }
    }
    const have = new Set(state.tx.map(txKey));
    const before = p.rows.length;
    p.rows = p.rows.filter((r) => !have.has(txKey(r)));
    p.dups = before - p.rows.length;
    pending = p;
    tab = 'movs';
    render();
  }

  /* ---------- Eventos ---------- */
  const num = (id) => { const v = Parser.parseNumber(($(id).value || '').trim()); return isNaN(v) ? 0 : (/^\s*-/.test($(id).value) ? -v : v); };
  const askNum = (msg) => { const s = prompt(msg); if (s === null) return null; const v = Parser.parseNumber(s); return isNaN(v) ? null : v; };

  const ACT = {
    import: () => $('#file').click(),
    print: () => window.print(),
    'p-cancel': () => { pending = null; },
    'p-flip': () => pending.rows.forEach((r) => { r.amount = -r.amount; r.cat = categorize(r.desc, r.amount); }),
    'p-sign': (el) => { const r = pending.rows[+el.dataset.i]; r.amount = -r.amount; r.cat = categorize(r.desc, r.amount); },
    'p-save': () => {
      const rows = pending.rows.filter((r) => r.on);
      for (const r of rows) state.tx.push({ id: uid(), date: r.date, desc: r.desc, amount: r.amount, cat: r.cat, src: r.src });
      if (rows.length) month = rows.map((r) => r.date.slice(0, 7)).sort().pop();
      pending = null; tab = 'cobrador';
    },
    'm-add': () => {
      const a = num('#m-amount'), d = $('#m-desc').value.trim(), date = $('#m-date').value;
      if (!a || !d || !date) return alert('Completa fecha, descripción y valor.');
      state.tx.push({ id: uid(), date, desc: d, amount: a, cat: categorize(d, a), src: 'manual' });
      month = date.slice(0, 7);
    },
    't-del': (el) => { state.tx = state.tx.filter((t) => t.id !== el.dataset.id); },
    'd-add': () => {
      const name = $('#d-name').value.trim(), balance = num('#d-balance');
      if (!name || !(balance > 0)) return alert('Escribe el nombre y el saldo de la deuda.');
      state.debts.push({ id: uid(), name, balance, rate: num('#d-rate'), min: num('#d-min'), dueDay: Math.min(31, Math.max(0, Math.round(num('#d-day')))) });
    },
    'd-del': (el) => { if (confirm('¿Eliminar esta deuda?')) state.debts = state.debts.filter((d) => d.id !== el.dataset.id); },
    'd-pay': (el) => {
      const d = state.debts.find((x) => x.id === el.dataset.id);
      const v = askNum(`¿Cuánto pagaste a “${d.name}”? (saldo ${money(+d.balance)})`);
      if (!v) return;
      d.balance = Math.max(0, Math.round((d.balance - v) * 100) / 100);
      d.paidMonth = todayISO().slice(0, 7);
    },
    'g-new': () => {
      const name = $('#g-name').value.trim(), target = num('#g-target');
      if (!name || !(target > 0)) return alert('Escribe el nombre y el monto de la meta.');
      state.goals.push({ id: uid(), name, target, saved: 0, deadline: $('#g-deadline').value || '' });
    },
    'g-add': (el) => { const g = state.goals.find((x) => x.id === el.dataset.id); const v = askNum(`¿Cuánto aportas a “${g.name}”?`); if (v) g.saved += v; },
    'g-del': (el) => { if (confirm('¿Eliminar esta meta?')) state.goals = state.goals.filter((g) => g.id !== el.dataset.id); },
    export: () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' }));
      a.download = `cobrador-${todayISO()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    restore: () => $('#backupFile').click(),
    wipe: () => { if (confirm('Se borrarán todos los movimientos, deudas y metas de este dispositivo. ¿Continuar?')) { state = blank(); month = null; } },
  };

  const CH = {
    'p-on': (el) => { pending.rows[+el.dataset.i].on = el.checked; },
    'p-cat': (el) => { pending.rows[+el.dataset.i].cat = el.value; },
    't-cat': (el) => {
      const t = state.tx.find((x) => x.id === el.dataset.id), k = merchant(t.desc);
      state.rules[k] = el.value;
      state.tx.forEach((x) => { if (merchant(x.desc) === k) x.cat = el.value; });
    },
    'f-cat': (el) => { filter.cat = el.value; },
    'f-q': (el) => { filter.q = el.value; },
    method: (el) => { state.settings.method = el.value; },
    extra: (el) => { state.settings.extra = Math.abs(Parser.parseNumber(el.value)) || 0; },
    's-need': (el) => { state.settings.need = Math.abs(parseInt(el.value, 10)) || 0; },
    's-want': (el) => { state.settings.want = Math.abs(parseInt(el.value, 10)) || 0; },
    's-save': (el) => { state.settings.save = Math.abs(parseInt(el.value, 10)) || 0; },
    'h-th': (el) => { state.settings.hormiga = Math.abs(Parser.parseNumber(el.value)) || null; },
    symbol: (el) => { state.settings.symbol = el.value.trim() || '$'; },
  };

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    if (t) { tab = t.dataset.tab; render(); return; }
    const a = e.target.closest('[data-act]');
    if (a && ACT[a.dataset.act]) { ACT[a.dataset.act](a); save(); render(); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'month') { month = el.value; render(); return; }
    if (el.id === 'file') { const fs = [...el.files]; el.value = ''; if (fs.length) importFiles(fs); return; }
    if (el.id === 'backupFile') {
      const f = el.files[0]; el.value = '';
      if (f) f.text().then((txt) => {
        const d = JSON.parse(txt);
        if (!d || !Array.isArray(d.tx)) throw new Error();
        state = Object.assign(blank(), d, { settings: Object.assign(blank().settings, d.settings) });
        month = null; save(); render();
      }).catch(() => alert('Ese archivo no es una copia de seguridad válida.'));
      return;
    }
    if (el.dataset.ch && CH[el.dataset.ch]) {
      CH[el.dataset.ch](el); save(); render();
      if (el.dataset.ch === 'f-q') { const q = $('#f-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    }
  });
  document.addEventListener('dragover', (e) => { if (e.target.closest && e.target.closest('#drop')) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    if (!(e.target.closest && e.target.closest('#drop'))) return;
    e.preventDefault();
    const fs = [...e.dataTransfer.files];
    if (fs.length) importFiles(fs);
  });

  render();
})();
