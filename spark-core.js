/* SPARK AUTO — données + suivi client + vrais avis.
   Sans config Supabase : mode démo (localStorage, un seul navigateur).
   Avec config : données partagées entre clients et admin. */
window.SPARK_CONFIG = Object.assign({ url: 'https://tfshdytrbuclgxtxkjqb.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRmc2hkeXRyYnVjbGd4dHhranFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU0MTg3MTEsImV4cCI6MjEwMDk5NDcxMX0.G78lz9hyL_5QHpTusL4TRhYKJi3LgbsmF68R7Z_yJ8E', whatsapp: '22893709992', pin: '1234', loyalty: 10000, reminderDays: 90 }, window.SPARK_CONFIG);
(function () {
  const C = SPARK_CONFIG, R = !!(C.url && C.key);
  const L = k => JSON.parse(localStorage.getItem(k) || '[]'), S = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const K = { requests: 'sp_req', reviews: 'sp_rev', parts: 'sp_parts' };
  async function api(m, p, b, t, x) {
    const r = await fetch(C.url + p, { method: m, body: b ? JSON.stringify(b) : undefined,
      headers: Object.assign({ apikey: C.key, Authorization: 'Bearer ' + (t || C.key), 'Content-Type': 'application/json' }, x) });
    if (!r.ok) throw new Error(await r.text());
    return r.status === 204 ? null : r.json().catch(() => null);
  }
  const code = () => 'SP-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
  const MIN = { Prefer: 'return=minimal' };
  window.SparkDB = {
    remote: R,
    async addRequest(d) {
      Object.assign(d, { code: code(), status: 'nouveau', amount: 0, created_at: new Date().toISOString() });
      if (R) await api('POST', '/rest/v1/requests', d, 0, MIN);
      else { d.id = Date.now(); S(K.requests, [d, ...L(K.requests)]); }
      return d.code;
    },
    async track(c) {
      c = c.trim().toUpperCase();
      if (R) { const r = await api('POST', '/rest/v1/rpc/track', { c }); return r && r[0] || null; }
      return L(K.requests).find(x => x.code === c) || null;
    },
    async addReview(d) {
      Object.assign(d, { approved: false, created_at: new Date().toISOString() });
      if (R) await api('POST', '/rest/v1/reviews', d, 0, MIN);
      else { d.id = Date.now(); S(K.reviews, [d, ...L(K.reviews)]); }
    },
    async approved() {
      return R ? api('GET', '/rest/v1/reviews?select=*&approved=eq.true&order=created_at.desc') : L(K.reviews).filter(x => x.approved);
    },
    async login(e, p) {
      if (!R) return p === C.pin ? 'local' : null;
      const r = await api('POST', '/auth/v1/token?grant_type=password', { email: e, password: p });
      return r && r.access_token;
    },
    async rpc(f, a, t) { return R ? api('POST', '/rest/v1/rpc/' + f, a || {}, t) : null; },
    async parts() { return R ? api('GET', '/rest/v1/parts?select=*&available=eq.true&order=name') : L(K.parts).filter(x => x.available !== false); },
    async add(tb, d, t) {
      if (R) return api('POST', '/rest/v1/' + tb, d, t, MIN);
      const a = (Array.isArray(d) ? d : [d]).map((x, i) => ({ ...x, id: Date.now() + i, created_at: new Date().toISOString() }));
      S(K[tb], [...a, ...L(K[tb])]);
    },
    async pubSettings() {
      if (R) { const r = await api('GET', '/rest/v1/settings?select=key,value&key=like.public:*'); return Object.fromEntries((r || []).map(x => [x.key.slice(7), x.value])); }
      const o = JSON.parse(localStorage.getItem('sp_set') || '{}'); return Object.fromEntries(Object.entries(o).filter(e => e[0].startsWith('public:')).map(e => [e[0].slice(7), e[1]]));
    },
    async allSettings(t) {
      if (R) { const r = await api('GET', '/rest/v1/settings?select=key,value', 0, t); return Object.fromEntries((r || []).map(x => [x.key, x.value])); }
      return JSON.parse(localStorage.getItem('sp_set') || '{}');
    },
    async setSetting(k, v, t) {
      if (R) return api('POST', '/rest/v1/settings?on_conflict=key', { key: k, value: v }, t, { Prefer: 'resolution=merge-duplicates,return=minimal' });
      const o = JSON.parse(localStorage.getItem('sp_set') || '{}'); o[k] = v; localStorage.setItem('sp_set', JSON.stringify(o));
    },
    async list(tb, t) { return R ? api('GET', `/rest/v1/${tb}?select=*&order=created_at.desc`, 0, t) : L(K[tb]); },
    async patch(tb, id, p, t) {
      if (R) return api('PATCH', `/rest/v1/${tb}?id=eq.${id}`, p, t, MIN);
      S(K[tb], L(K[tb]).map(x => x.id == id ? { ...x, ...p } : x));
    },
    async del(tb, id, t) {
      if (R) return api('DELETE', `/rest/v1/${tb}?id=eq.${id}`, 0, t, MIN);
      S(K[tb], L(K[tb]).filter(x => x.id != id));
    }
  };
  window.SPARK_STATUS = [['nouveau', 'Demande reçue'], ['diagnostic', 'Diagnostic en cours'], ['devis', 'Devis envoyé'],
    ['en cours', 'Réparation en cours'], ['prêt', 'Prêt à récupérer'], ['terminé', 'Terminé']];

  /* Langue : traduction automatique Google (FR / EN / PT) */
  const nst = document.querySelector('.nav-status');
  if (nst) {
    const cur = (document.cookie.match(/googtrans=\/fr\/(\w+)/) || [])[1] || 'fr';
    const sel = document.createElement('select');
    sel.innerHTML = '<option value="fr">FR</option><option value="en">EN</option><option value="pt">PT</option>';
    sel.value = cur; sel.className = 'notranslate'; sel.setAttribute('translate', 'no');
    sel.style.cssText = 'background:transparent;color:var(--yellow);border:1px solid var(--yellow-dim,#8a7000);padding:6px;font-size:12px;margin-right:.5rem';
    sel.onchange = () => { document.cookie = 'googtrans=/fr/' + sel.value + '; path=/'; location.reload(); };
    nst.prepend(sel);
    const fx = document.createElement('style');
    fx.textContent = 'nav{flex-wrap:nowrap!important}.nav-links.open{top:100%!important}@media(max-width:600px){nav .status-dot{display:none!important}.nav-burger{margin-left:.3rem!important;width:36px!important}nav select.notranslate{margin-right:.3rem!important;padding:6px 2px!important}}';
    document.head.appendChild(fx);
    if (cur !== 'fr') {
      const g = document.createElement('div'); g.id = 'gt'; g.style.display = 'none'; document.body.appendChild(g);
      const st = document.createElement('style'); st.textContent = '.skiptranslate iframe,.goog-te-banner-frame{display:none!important}body{top:0!important}'; document.head.appendChild(st);
      window.gtInit = () => new google.translate.TranslateElement({ pageLanguage: 'fr', autoDisplay: false }, 'gt');
      const s = document.createElement('script'); s.src = 'https://translate.google.com/translate_a/element.js?cb=gtInit'; document.head.appendChild(s);
    }
  }
  const cn = document.getElementById('c-none');
  if (cn) SparkDB.parts().then(a => { if (!a || !a.length) cn.textContent = 'Le catalogue est en cours de mise à jour. Demandez-nous votre pièce sur WhatsApp.'; }).catch(() => {});
  if (!document.getElementById('booking-form')) return; /* la suite ne concerne que la page publique */
  const $ = i => document.getElementById(i), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  $('f-desc').parentElement.insertAdjacentHTML('beforebegin', '<div class="form-field"><label class="form-label">Code de parrainage (facultatif)</label><input type="text" id="f-ref" class="form-input" placeholder="SP-XXXXXX" style="text-transform:uppercase"></div>');
  const rp = new URLSearchParams(location.search).get('ref'); if (rp) $('f-ref').value = rp.toUpperCase();
  /* 1. Réservation enregistrée + code de suivi */
  window.submitBooking = async function () {
    const v = i => $(i).value.trim();
    const d = { name: v('f-name'), phone: v('f-phone'), type: v('f-type'), brand: v('f-brand'), model: v('f-model'),
      year: v('f-year') || null, date: v('f-date') || null, descr: v('f-desc'), referrer: v('f-ref') || null,
      workshop: (document.querySelector('input[name="workshop"]:checked') || {}).value || '' };
    if (!d.name || !d.phone || !d.type || !d.descr) { alert('Veuillez remplir les champs obligatoires (*)'); return; }
    let c;
    try { c = await SparkDB.addRequest(d); } catch (e) { alert("L'envoi a échoué. Vérifiez votre connexion et réessayez."); return; }
    $('booking-form').style.display = 'none';
    const ok = $('form-success'); ok.style.display = 'block';
    const msg = `NOUVELLE DEMANDE — SPARK AUTO\nCode : ${c}\nNom : ${d.name}\nTél : ${d.phone}\nType : ${d.type}\nVéhicule : ${d.brand} ${d.model} ${d.year || ''}\nAtelier : ${d.workshop}\nDescription : ${d.descr}`;
    $('wa-link').href = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(msg)}`;
    let rw = {}; try { rw = await SparkDB.pubSettings(); } catch (e) {}
    const rwTxt = rw.referral_reward
      ? `C&rsquo;est aussi votre code de parrainage : dès que ${esc(rw.referral_target || 1)} ami(s) le saisissent à leur réservation, vous recevez : ${esc(rw.referral_reward)}.`
      : 'C&rsquo;est aussi votre code de parrainage : un ami qui le saisit à sa réservation peut vous faire gagner une récompense du garage.';
    ok.querySelector('.form-success-text').insertAdjacentHTML('afterbegin',
      `<strong style="display:block;font-family:var(--mono);font-size:22px;color:var(--yellow);margin-bottom:.8rem">${c}</strong>Gardez ce code pour suivre votre véhicule en ligne. ${rwTxt}<br><br>`);
  };

  /* 2. Suivi de véhicule */
  const sec = document.createElement('section');
  sec.id = 'suivi';
  sec.style.cssText = 'padding:5rem 3rem;background:var(--black-2);text-align:center';
  sec.innerHTML = `<style>
    #suivi h2{font-family:var(--cond);font-size:clamp(2rem,5vw,3rem);font-weight:700;color:var(--white);margin-bottom:.6rem}
    #suivi p.s{color:var(--white-dim);font-family:var(--body);margin-bottom:1.6rem}
    #suivi .row{display:flex;gap:.6rem;justify-content:center;flex-wrap:wrap}
    #suivi input{max-width:260px;text-transform:uppercase;text-align:center}
    #suivi button{background:var(--yellow);color:var(--black);border:0;padding:12px 26px;font-family:var(--cond);font-weight:700;font-size:15px;letter-spacing:.08em;cursor:pointer}
    #sv-res{max-width:640px;margin:2rem auto 0;text-align:left}
    .sv-step{display:flex;gap:.9rem;align-items:center;padding:.65rem 0;border-bottom:1px solid var(--white-ghost);font-family:var(--body);color:var(--white-dim)}
    .sv-step i{width:14px;height:14px;border-radius:50%;border:2px solid var(--yellow-dim);flex:none}
    .sv-step.done{color:var(--white)}.sv-step.done i{background:var(--yellow);border-color:var(--yellow)}
    .sv-step.now{color:var(--yellow);font-weight:600}.sv-step.now i{box-shadow:0 0 0 4px var(--yellow-glow)}
  </style>
  <h2>Suivez votre véhicule</h2>
  <p class="s">Entrez le code reçu après votre réservation.</p>
  <div class="row"><input id="sv-code" class="form-input" placeholder="SP-XXXXXX" maxlength="12"><button id="sv-go">Voir l'avancement</button></div>
  <div id="sv-res"></div>`;
  const loc = $('rating'); loc.parentNode.insertBefore(sec, loc);
  async function showTrack() {
    const out = $('sv-res'), c = $('sv-code').value;
    if (!c.trim()) return;
    out.innerHTML = '<p class="s" style="text-align:center">Recherche…</p>';
    let r = null; try { r = await SparkDB.track(c); } catch (e) {}
    if (!r) { out.innerHTML = '<p class="s" style="text-align:center">Aucune demande avec ce code. Vérifiez-le ou contactez-nous sur WhatsApp.</p>'; return; }
    const cur = SPARK_STATUS.findIndex(s => s[0] === r.status);
    out.innerHTML = `<p style="font-family:var(--mono);color:var(--white-dim);font-size:12px;margin-bottom:.6rem">${esc(r.code)} — ${esc(r.brand || '')} ${esc(r.model || '')} — ${esc(r.type)}</p>` +
      SPARK_STATUS.map((s, i) => `<div class="sv-step ${i < cur ? 'done' : i === cur ? 'now' : ''}"><i></i>${s[1]}</div>`).join('');
  }
  $('sv-go').onclick = showTrack; $('sv-code').onkeydown = e => { if (e.key === 'Enter') showTrack(); };

  /* 3. Vrais avis (remplace les avis simulés) */
  async function drawReviews() {
    let rv = []; try { rv = await SparkDB.approved(); } catch (e) {}
    const n = rv.length, cnt = [0, 0, 0, 0, 0, 0]; rv.forEach(x => cnt[x.stars]++);
    const avg = n ? rv.reduce((a, x) => a + x.stars, 0) / n : 0;
    $('avg-display').textContent = n ? avg.toFixed(1) : '—';
    $('avg-total').textContent = n ? `Basé sur ${n} avis` : 'Aucun avis pour le moment';
    $('avg-stars').innerHTML = [1, 2, 3, 4, 5].map(i => `<span class="rsd-star" style="${i <= Math.round(avg) ? '' : 'color:rgba(245,196,0,0.18)'}">★</span>`).join('');
    $('rating-bars').innerHTML = [5, 4, 3, 2, 1].map(i => `<div class="rbar-row"><span class="rbar-label">${i} ★</span><div class="rbar-track"><div class="rbar-fill" style="width:${n ? Math.round(cnt[i] / n * 100) : 0}%"></div></div><span class="rbar-count">${cnt[i]}</span></div>`).join('') +
      rv.slice(0, 4).map(x => `<p style="font-family:var(--body);color:var(--white-dim);margin-top:1rem;font-size:14px"><b style="color:var(--white)">${esc(x.name)}</b> — ${'★'.repeat(x.stars)}<br>${esc(x.comment)}</p>`).join('');
  }
  let val = 0;
  const w = $('stars-widget'); w.querySelectorAll('.star-btn').forEach(b => b.replaceWith(b.cloneNode(true))); /* retire les anciens écouteurs */
  const stars = w.querySelectorAll('.star-btn');
  w.insertAdjacentHTML('afterend', `<div id="rv-form" style="display:none;max-width:420px;margin-top:1rem;display:none;gap:.6rem;flex-direction:column">
    <input id="rv-name" class="form-input" placeholder="Votre nom"><textarea id="rv-text" class="form-textarea" placeholder="Votre commentaire" style="min-height:80px"></textarea>
    <button id="rv-send" style="background:var(--yellow);color:var(--black);border:0;padding:11px;font-family:var(--cond);font-weight:700;cursor:pointer">Envoyer mon avis</button></div>`);
  stars.forEach(s => s.onclick = () => {
    if (localStorage.getItem('sp_rated')) return;
    val = +s.dataset.val; stars.forEach((x, i) => x.classList.toggle('selected', i < val));
    $('rv-form').style.display = 'flex';
  });
  $('rv-send').onclick = async () => {
    const name = $('rv-name').value.trim(); if (!val || !name) { alert('Indiquez votre nom et votre note.'); return; }
    try { await SparkDB.addReview({ name, stars: val, comment: $('rv-text').value.trim() }); } catch (e) { alert("L'envoi a échoué, réessayez."); return; }
    localStorage.setItem('sp_rated', '1'); $('rv-form').style.display = 'none';
    const m = $('rating-submitted'); m.textContent = '✓ Merci ! Votre avis sera publié après validation.'; m.style.display = 'block';
  };
  if (localStorage.getItem('sp_rated')) $('rating-submitted').style.display = 'block';
  drawReviews();
})();
