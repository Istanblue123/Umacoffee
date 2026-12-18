/* Uma Kopi - penghubung ke Supabase (database online + login).
   Dipakai hanya jika aplikasi dibuka di luar Claude dan config.js sudah diisi. */
(function () {
  if (window.claude) return;
  var C = window.UMA_CONFIG || {};
  if (!C.url || !C.key) return;                       // belum dikonfigurasi: aplikasi jalan mode lokal
  if (!window.supabase) { window.addEventListener('DOMContentLoaded', function () { document.body.insertAdjacentHTML('afterbegin', '<div style="padding:24px;font:16px sans-serif">Gagal memuat pustaka Supabase. Periksa koneksi internet lalu muat ulang.</div>'); }); return; }
  var sb = window.supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true } });
  var subs = [], role = 'viewer', session = null, ready = null, U = null, tmr = null;

  function mapErr(e) {
    var m = (e && e.message) || '';
    var net = !navigator.onLine || /fetch|network|timeout|load failed/i.test(m) || (e && e.status === 0);
    var x = new Error(m || 'error'); x.code = net ? 'network' : 'invalid_argument'; return x;
  }
  async function fetchCol(c) {
    var out = [], i = 0;
    for (;;) {
      var r = await sb.from('docs').select('id,data').eq('col', c).range(i, i + 999);
      if (r.error) throw r.error;
      out = out.concat(r.data || []);
      if (!r.data || r.data.length < 1000) break;
      i += 1000;
    }
    return out;
  }
  function emit(s) {
    fetchCol(s.c).then(function (rows) {
      if (s.order) rows.sort(function (a, b) { var x = a.data[s.order[0]], y = b.data[s.order[0]]; return s.order[1] === 'desc' ? y - x : x - y; });
      if (s.max) rows = rows.slice(0, s.max);
      s.cb({ docs: rows.map(function (r) { return { id: r.id, data: function () { return r.data; } }; }) });
    }).catch(function (e) { if (s.er) s.er(mapErr(e)); });
  }
  function refresh() { clearTimeout(tmr); tmr = setTimeout(function () { subs.forEach(emit); }, 300); }
  var DB = {
    collection: function (c) {
      var q = { c: c };
      var api = {
        orderBy: function (f, d) { q.order = [f, d || 'asc']; return api; },
        limit: function (n) { q.max = n; return api; },
        onSnapshot: function (cb, er) { q.cb = cb; q.er = er; subs.push(q); emit(q); return function () { subs = subs.filter(function (x) { return x !== q; }); }; }
      };
      return api;
    },
    doc: function (path) {
      var i = path.indexOf('/'), col = path.slice(0, i), id = path.slice(i + 1);
      return {
        set: async function (d) { var r = await sb.from('docs').upsert({ col: col, id: id, data: d, updated_at: new Date().toISOString() }); if (r.error) throw mapErr(r.error); },
        delete: async function () { var r = await sb.from('docs').delete().eq('col', col).eq('id', id); if (r.error) throw mapErr(r.error); }
      };
    }
  };
  function init() {
    if (ready) return ready;
    ready = (async function () {
      try {
        var g = await sb.auth.getSession(); session = g.data && g.data.session;
        if (session) {
          var p = await sb.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
          role = (p.data && p.data.role) || 'viewer';
          U = {
            id: function () { return session.user.id; }, email: function () { return session.user.email; },
            can: async function () { return role === 'owner' || role === 'contributor'; },
            isOwner: async function () { return role === 'owner'; }, canEdit: async function () { return role === 'owner'; }
          };
        }
      } catch (e) { U = null; }
      try { sb.channel('docs-live').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, refresh).subscribe(); } catch (e) {}
      setInterval(function () { if (!document.hidden) subs.forEach(emit); }, 20000);
    })();
    return ready;
  }
  window.claude = { use: async function (n) { if (n === 'db') return DB; if (n === 'user') { await init(); return U; } return null; } };

  window.umaLogout = async function () { await sb.auth.signOut(); location.reload(); };
  window.umaLogin = function () {
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);display:grid;place-items:center;z-index:99';
    var f = 'width:100%;padding:12px;margin-bottom:8px;border:1.5px solid #ccc;border-radius:10px;font:16px sans-serif;box-sizing:border-box';
    o.innerHTML = '<div style="background:#fff;color:#14211b;border-radius:18px;padding:24px;width:min(380px,92vw);font:16px sans-serif"><h3 style="margin:0 0 12px">Login staf</h3><input id="ue" type="email" autocomplete="username" placeholder="Email" style="' + f + '"><input id="up" type="password" autocomplete="current-password" placeholder="Kata sandi" style="' + f + '"><div id="um" style="color:#c2383a;min-height:22px"></div><button id="ub" style="background:#12402f;color:#fff;border:0;border-radius:10px;padding:12px 18px;font-weight:700">Masuk</button> <button id="uc" style="background:#e2eee7;border:0;border-radius:10px;padding:12px 18px">Batal</button></div>';
    document.body.appendChild(o);
    var go = async function () {
      var r = await sb.auth.signInWithPassword({ email: o.querySelector('#ue').value.trim(), password: o.querySelector('#up').value });
      if (r.error) { o.querySelector('#um').textContent = 'Email atau kata sandi salah.'; return; }
      location.reload();
    };
    o.querySelector('#ub').onclick = go; o.querySelector('#uc').onclick = function () { o.remove(); };
    o.querySelector('#up').onkeydown = function (e) { if (e.key === 'Enter') go(); };
  };
  window.umaCreateStaff = async function (email, pw) {
    var c2 = window.supabase.createClient(C.url, C.key, { auth: { persistSession: false, autoRefreshToken: false } });
    var r = await c2.auth.signUp({ email: email, password: pw });
    return r.error ? { ok: false, msg: r.error.message } : { ok: true };
  };
  window.umaSetRole = async function (email, r) { await sb.from('profiles').update({ role: r }).eq('email', String(email).toLowerCase()); };
})();
