/* AyurSutra frontend - vanilla JS single page app */
const SLOTS = ['08:00','09:00','10:00','11:00','12:00','14:00','15:00','16:00','17:00'];
const PHASES = [
  ['Purvakarma', 'Preparation phase'],
  ['Pradhanakarma', 'Main cleansing phase'],
  ['Paschatkarma', 'Recovery phase']
];

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const content = $('#content');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ymd = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth()+1).padStart(2,'0') + '-' + String(x.getDate()).padStart(2,'0'); };
const dateKey = d => d ? new Date(d).toISOString().slice(0, 10) : '';        // stored dates are UTC midnight
const fmtDate = d => d ? new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric', timeZone:'UTC' }) : '';
const fmtKey = k => new Date(k + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short', timeZone:'UTC' });

const api = async (path, opts = {}) => {
  const res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
};

function toast(msg, isErr) {
  const t = $('#toast'); t.textContent = (isErr ? '⚠️ ' : '✅ ') + msg; t.className = 'toast' + (isErr ? ' err' : ''); t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3000);
}
const openModal = html => { $('#modalBox').innerHTML = html; $('#modal').hidden = false; };
const closeModal = () => { $('#modal').hidden = true; };
$('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

function confirmBox(message, okText = 'Delete') {
  return new Promise(resolve => {
    openModal(`<h3>Are you sure?</h3><p>${esc(message)}</p>
      <div class="modal-actions"><button class="btn" id="no">Cancel</button><button class="btn danger-fill" id="yes">${okText}</button></div>`);
    $('#yes').onclick = () => { closeModal(); resolve(true); };
    $('#no').onclick = () => { closeModal(); resolve(false); };
  });
}

/* ---------- Entity configuration ---------- */
const ENTITIES = {
  patients: {
    title: 'Patient', endpoint: '/patients',
    fields: [
      { key:'name', label:'Full name', type:'text', required:true, span:true, placeholder:'e.g. Ramesh Kumar' },
      { key:'age', label:'Age', type:'number', min:0, max:120 },
      { key:'gender', label:'Gender', type:'select', options:['Male','Female','Other'] },
      { key:'phone', label:'Phone number', type:'tel', placeholder:'10-digit mobile' },
      { key:'prakriti', label:'Prakriti (body type)', type:'select', options:['Vata','Pitta','Kapha','Vata-Pitta','Pitta-Kapha','Vata-Kapha','Tridosha'] },
      { key:'condition', label:'Chief complaint / diagnosis', type:'text', span:true, placeholder:'e.g. Chronic back pain' },
      { key:'medicalHistory', label:'Medical history', type:'textarea', span:true },
      { key:'allergies', label:'Allergies', type:'text', span:true, placeholder:'Leave blank if none' },
      { key:'status', label:'Status', type:'select', options:['Active','Completed','On Hold'], default:'Active' }
    ]
  },
  therapies: {
    title: 'Therapy', endpoint: '/therapies',
    fields: [
      { key:'name', label:'Therapy name', type:'text', required:true, span:true, suggestions:[
        'Snehana (Oleation)', 'Swedana (Steam therapy)', 'Abhyanga (Oil massage)',
        'Vamana', 'Virechana', 'Basti (Medicated enema)', 'Nasya',
        'Raktamokshana', 'Shirodhara', 'Samsarjana Krama (Diet plan)',
        'Kati Basti', 'Janu Basti', 'Patra Pinda Sweda', 'Takradhara'
      ]},
      { key:'phase', label:'Phase', type:'select', options:PHASES.map(p => p[0]), required:true },
      { key:'durationMin', label:'Duration (minutes)', type:'number', min:10, default:60 },
      { key:'description', label:'Description', type:'textarea', span:true },
      { key:'precautions', label:'Precautions / contraindications', type:'textarea', span:true }
    ]
  },
  plans: {
    title: 'Treatment Plan', endpoint: '/plans',
    fields: [
      { key:'patient', label:'Patient', type:'ref', ref:'patients', required:true, span:true },
      { key:'name', label:'Plan name', type:'text', required:true, span:true, placeholder:'e.g. 21-day Virechana Kalpa' },
      { key:'startDate', label:'Start date', type:'date', required:true, default:'today' },
      { key:'durationDays', label:'Duration (days)', type:'number', min:1, default:21 },
      { key:'status', label:'Status', type:'select', options:['Planned','Ongoing','Completed','Cancelled'], default:'Planned' },
      { key:'notes', label:'Notes', type:'textarea', span:true }
    ]
  },
  appointments: {
    title: 'Therapy Session', endpoint: '/appointments',
    fields: [
      { key:'patient', label:'Patient', type:'ref', ref:'patients', required:true },
      { key:'therapy', label:'Therapy', type:'ref', ref:'therapies', required:true, showMeta:true },
      { key:'therapist', label:'Therapist', type:'therapist', required:true, placeholder:'Type or pick a name' },
      { key:'date', label:'Date', type:'date', required:true, default:'today' },
      { key:'slot', label:'Time slot (grey = already booked)', type:'slot', required:true, span:true },
      { key:'status', label:'Status', type:'select', options:['Scheduled','Completed','Cancelled','No-show'], default:'Scheduled' },
      { key:'notes', label:'Notes', type:'textarea', span:true }
    ]
  }
};

const state = { view:'dashboard', mode:'week', weekOffset:0, patientFilter:'All', apptFilter:'All', cache:[] };

/* ---------- Dashboard ---------- */
async function showDashboard() {
  const d = await api('/dashboard?date=' + ymd(new Date()));
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  content.innerHTML = `
    <div class="hero">
      <div><h3>🙏 ${greet}, Doctor</h3><p>${d.todays.length ? `You have ${d.todays.length} session(s) today.` : 'No sessions scheduled for today.'}</p></div>
      <div class="actions"><button class="btn" data-quick="patients">+ New Patient</button><button class="btn" data-quick="appointments">+ Book Session</button></div>
    </div>
    <div class="cards">
      <div class="stat" data-go="patients"><b>${d.patients}</b><span>Total patients</span></div>
      <div class="stat" data-go="patients"><b>${d.activePatients}</b><span>Active patients</span></div>
      <div class="stat" data-go="appointments"><b>${d.upcoming}</b><span>Upcoming sessions</span></div>
      <div class="stat" data-go="therapies"><b>${d.therapies}</b><span>Therapies offered</span></div>
    </div>
    <div class="panel"><h3>📅 Today's sessions</h3>
    ${d.todays.length ? `<table><thead><tr><th>Time</th><th>Patient</th><th>Therapy</th><th>Therapist</th><th>Status</th><th></th></tr></thead><tbody>
      ${d.todays.map(a => `<tr><td><b>${esc(a.slot)}</b></td><td>${esc(a.patient?.name)}</td><td>${esc(a.therapy?.name)}</td><td>${esc(a.therapist)}</td>
        <td><span class="badge ${a.status}">${a.status}</span></td>
        <td>${a.status === 'Scheduled' ? `<button class="btn sm ok" data-done="${a._id}">✔ Mark done</button>` : ''}</td></tr>`).join('')}</tbody></table>`
      : `<div class="empty"><div class="big">🌿</div><p>A quiet day. Book a session to get started.</p><button class="btn primary" data-quick="appointments">+ Book Session</button></div>`}
    </div>`;
}

/* ---------- Patients ---------- */
async function showPatients() {
  const q = $('#search').value.trim();
  let rows = await api('/patients' + (q ? '?q=' + encodeURIComponent(q) : ''));
  state.cache = rows;
  const filters = ['All','Active','Completed','On Hold'];
  if (state.patientFilter !== 'All') rows = rows.filter(r => r.status === state.patientFilter);
  const chips = `<div class="filters">${filters.map(f => `<button class="chip ${state.patientFilter === f ? 'sel' : ''}" data-pfilter="${f}">${f}</button>`).join('')}</div>`;
  if (!rows.length) return content.innerHTML = chips + emptyState('🧑‍⚕️', q ? 'No patients match your search.' : 'No patients yet.', 'Add your first patient');
  content.innerHTML = chips + `<div class="panel"><table><thead><tr><th>Name</th><th>Age</th><th>Phone</th><th>Prakriti</th><th>Condition</th><th>Status</th><th></th></tr></thead><tbody>
    ${rows.map(p => `<tr class="clickable" data-profile="${p._id}"><td><b>${esc(p.name)}</b></td><td>${esc(p.age)}</td><td>${esc(p.phone)}</td><td>${esc(p.prakriti)}</td><td>${esc(p.condition)}</td>
      <td><span class="badge ${esc((p.status||'').split(' ')[1] || p.status)}">${esc(p.status)}</span></td>
      <td><div class="row-actions"><button class="btn sm ok" data-bookfor="${p._id}">+ Book</button><button class="btn sm" data-edit="${p._id}">Edit</button><button class="btn sm danger" data-del="${p._id}">Delete</button></div></td></tr>`).join('')}
  </tbody></table></div>`;
}

async function showProfile(id) {
  const [p, appts, plans] = await Promise.all([api('/patients/' + id), api('/appointments'), api('/plans')]);
  const mine = appts.filter(a => a.patient?._id === id);
  const myPlans = plans.filter(x => x.patient?._id === id);
  const f = (l, v) => `<div><span>${l}</span>${esc(v) || '—'}</div>`;
  openModal(`<h3>🧑‍⚕️ ${esc(p.name)} <span class="badge">${esc(p.status)}</span></h3>
    <div class="detail">${f('Age', p.age)}${f('Gender', p.gender)}${f('Phone', p.phone)}${f('Prakriti', p.prakriti)}
      <div class="span"><span>Chief complaint</span>${esc(p.condition) || '—'}</div>
      <div class="span"><span>Medical history</span>${esc(p.medicalHistory) || '—'}</div>
      <div class="span"><span>Allergies</span>${esc(p.allergies) || 'None recorded'}</div></div>
    <div class="mini"><h4>📋 Treatment plans</h4><ul>${myPlans.map(x => `<li>${esc(x.name)} • starts ${fmtDate(x.startDate)} • ${x.durationDays} days • <span class="badge ${x.status}">${x.status}</span></li>`).join('') || '<li class="muted">No plans yet</li>'}</ul></div>
    <div class="mini"><h4>📅 Session history</h4><ul>${mine.map(a => `<li>${fmtDate(a.date)} ${esc(a.slot)} • ${esc(a.therapy?.name)} • ${esc(a.therapist)} • <span class="badge ${a.status}">${a.status}</span></li>`).join('') || '<li class="muted">No sessions yet</li>'}</ul></div>
    <div class="modal-actions"><button class="btn" onclick="closeModal()">Close</button>
      <button class="btn" data-edit-profile="${id}">Edit</button><button class="btn primary" data-bookfor="${id}">+ Book session</button></div>`);
}

/* ---------- Therapies ---------- */
async function showTherapies() {
  const q = $('#search').value.trim();
  const rows = await api('/therapies' + (q ? '?q=' + encodeURIComponent(q) : ''));
  state.cache = rows;
  if (!rows.length) return content.innerHTML = emptyState('💆', 'No therapies found.', 'Add a therapy');
  content.innerHTML = PHASES.map(([ph, sub]) => {
    const list = rows.filter(t => t.phase === ph);
    if (!list.length) return '';
    return `<h3 class="phase-title"><span class="badge ${ph}">${ph}</span> <span class="muted">${sub}</span></h3><div class="grid">
      ${list.map(t => `<div class="tcard"><h4>${esc(t.name)}</h4><span class="muted">⏱ ${t.durationMin} minutes</span>
        <p class="muted">${esc(t.description)}</p>${t.precautions ? `<div class="warn">⚠️ ${esc(t.precautions)}</div>` : ''}
        <div class="row-actions"><button class="btn sm" data-edit="${t._id}">Edit</button><button class="btn sm danger" data-del="${t._id}">Delete</button></div></div>`).join('')}</div>`;
  }).join('');
}

/* ---------- Treatment plans ---------- */
async function showPlans() {
  const rows = await api('/plans'); state.cache = rows;
  if (!rows.length) return content.innerHTML = emptyState('📋', 'No treatment plans yet.', 'Create a plan');
  const today = new Date(ymd(new Date()) + 'T00:00:00Z');
  content.innerHTML = `<div class="panel"><table><thead><tr><th>Patient</th><th>Plan</th><th>Start</th><th>End</th><th>Progress</th><th>Status</th><th></th></tr></thead><tbody>
    ${rows.map(p => {
      const s = new Date(p.startDate), e = new Date(s); e.setUTCDate(s.getUTCDate() + p.durationDays);
      const pct = Math.max(0, Math.min(100, Math.round((today - s) / (e - s) * 100)));
      return `<tr><td><b>${esc(p.patient?.name)}</b></td><td>${esc(p.name)}</td><td>${fmtDate(s)}</td><td>${fmtDate(e)}</td>
        <td><div class="bar"><i style="width:${pct}%"></i></div></td><td><span class="badge ${p.status}">${p.status}</span></td>
        <td><div class="row-actions"><button class="btn sm" data-edit="${p._id}">Edit</button><button class="btn sm danger" data-del="${p._id}">Delete</button></div></td></tr>`;
    }).join('')}</tbody></table></div>`;
}

/* ---------- Appointments (weekly calendar + list) ---------- */
function weekDays(offset) {
  const t = new Date(ymd(new Date()) + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7) + offset * 7);
  return [...Array(7)].map((_, i) => { const d = new Date(t); d.setUTCDate(t.getUTCDate() + i); return d.toISOString().slice(0, 10); });
}

async function showAppointments() {
  const rows = await api('/appointments'); state.cache = rows;
  const toggle = `<div class="weekbar"><div class="filters" style="margin:0">
      <button class="chip ${state.mode === 'week' ? 'sel' : ''}" data-mode="week">📆 Week view</button>
      <button class="chip ${state.mode === 'list' ? 'sel' : ''}" data-mode="list">📃 List view</button></div></div>`;
  if (!rows.length && state.mode === 'list') return content.innerHTML = toggle + emptyState('📅', 'No sessions scheduled yet.', 'Book a session');
  content.innerHTML = toggle + (state.mode === 'week' ? weekView(rows) : listView(rows));
}

function weekView(rows) {
  const days = weekDays(state.weekOffset), todayKey = ymd(new Date());
  return `<div class="weekbar"><button class="btn sm" data-wk="-1">◀ Prev</button><b>${fmtKey(days[0])} – ${fmtKey(days[6])}</b>
      <button class="btn sm" data-wk="1">Next ▶</button><button class="btn sm" data-wk="0">Today</button>
      <span class="muted">💡 Click any empty cell to book that slot</span></div>
    <div class="panel"><table class="cal"><thead><tr><th></th>${days.map(d => `<th class="${d === todayKey ? 'today' : ''}">${fmtKey(d)}</th>`).join('')}</tr></thead><tbody>
    ${SLOTS.map(s => `<tr><td class="time">${s}</td>${days.map(d => {
      const items = rows.filter(a => dateKey(a.date) === d && a.slot === s);
      return `<td>${items.map(a => `<div class="appt ${a.status}" data-edit="${a._id}" title="${esc(a.therapy?.name)} • ${esc(a.therapist)}"><b>${esc(a.patient?.name)}</b><br>${esc(a.therapy?.name)}</div>`).join('')}
        <button class="addcell" data-book="${d}|${s}" title="Book ${s} on ${fmtKey(d)}">+</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function listView(rows) {
  const todayKey = ymd(new Date());
  const filters = ['All','Today','Upcoming','Completed','Cancelled'];
  let list = rows;
  if (state.apptFilter === 'Today') list = rows.filter(a => dateKey(a.date) === todayKey);
  if (state.apptFilter === 'Upcoming') list = rows.filter(a => dateKey(a.date) >= todayKey && a.status === 'Scheduled');
  if (state.apptFilter === 'Completed') list = rows.filter(a => a.status === 'Completed');
  if (state.apptFilter === 'Cancelled') list = rows.filter(a => ['Cancelled','No-show'].includes(a.status));
  const chips = `<div class="filters">${filters.map(f => `<button class="chip ${state.apptFilter === f ? 'sel' : ''}" data-afilter="${f}">${f}</button>`).join('')}</div>`;
  if (!list.length) return chips + `<div class="panel"><div class="empty"><p>No sessions in this filter.</p></div></div>`;
  return chips + `<div class="panel"><table><thead><tr><th>Date</th><th>Time</th><th>Patient</th><th>Therapy</th><th>Therapist</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.map(a => `<tr><td>${fmtDate(a.date)}</td><td><b>${esc(a.slot)}</b></td><td>${esc(a.patient?.name)}</td><td>${esc(a.therapy?.name)}</td><td>${esc(a.therapist)}</td>
      <td><span class="badge ${a.status}">${a.status}</span></td>
      <td><div class="row-actions">${a.status === 'Scheduled' ? `<button class="btn sm ok" data-done="${a._id}">✔ Done</button>` : ''}
      <button class="btn sm" data-edit="${a._id}">Edit</button><button class="btn sm danger" data-del="${a._id}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

const emptyState = (icon, msg, btn) => `<div class="panel"><div class="empty"><div class="big">${icon}</div><p>${msg}</p><button class="btn primary" id="emptyAdd">+ ${btn}</button></div></div>`;

/* ---------- Form modal ---------- */
async function openForm(record = null, prefill = {}) {
  const cfg = ENTITIES[state.view];
  const refs = {};
  for (const f of cfg.fields.filter(f => f.type === 'ref')) refs[f.ref] = await api('/' + f.ref);
  const therapists = state.view === 'appointments' ? [...new Set((await api('/appointments')).map(a => a.therapist))] : [];
  const therapyNames = state.view === 'therapies'
    ? [...new Set([...(await api('/therapies')).map(t => t.name), ...(cfg.fields.find(f => f.key === 'name')?.suggestions || [])])]
    : [];

  const fieldHtml = f => {
    let val = record ? record[f.key] : (prefill[f.key] ?? f.default ?? '');
    if (val && typeof val === 'object') val = val._id;
    if (f.type === 'date') val = val === 'today' ? ymd(new Date()) : (record ? dateKey(val) : val);
    const a = `name="${f.key}" ${f.required ? 'required' : ''} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}`;
    let input;
    if (f.type === 'select') input = `<select ${a}><option value="">— select —</option>${f.options.map(o => `<option ${o === val ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    else if (f.type === 'ref') input = `<select ${a}><option value="">— select —</option>${refs[f.ref].map(o => `<option value="${o._id}" ${o._id === val ? 'selected' : ''}>${esc(o.name)}${f.showMeta && o.durationMin ? ` (${o.durationMin} min)` : ''}</option>`).join('')}</select>`;
    else if (f.type === 'textarea') input = `<textarea rows="2" ${a}>${esc(val)}</textarea>`;
    else if (f.type === 'therapist') input = `<input list="tlist" ${a} value="${esc(val)}" autocomplete="off"><datalist id="tlist">${therapists.map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
    else if (f.type === 'slot') input = `<input type="hidden" ${a} value="${esc(val)}"><div class="slots" id="slotBox"></div>`;
    else if (f.suggestions) input = `<input type="${f.type}" list="therapySuggestions" ${a} value="${esc(val)}" autocomplete="off"><datalist id="therapySuggestions">${therapyNames.map(name => `<option value="${esc(name)}">`).join('')}</datalist>`;
    else input = `<input type="${f.type}" ${a} value="${esc(val)}" ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''}>`;
    return `<div class="field ${f.span ? 'span' : ''}"><label>${f.label}${f.required ? ' *' : ''}</label>${input}</div>`;
  };

  openModal(`<form id="form"><h3>${record ? 'Edit' : 'Add'} ${cfg.title}</h3><div class="form-grid">${cfg.fields.map(fieldHtml).join('')}</div>
    <p class="error" id="formError"></p>
    <div class="modal-actions"><button type="button" class="btn" onclick="closeModal()">Cancel</button><button type="submit" class="btn primary">💾 Save</button></div></form>`);
  const form = $('#form');

  if (state.view === 'appointments') {
    const refresh = async () => {
      const t = form.therapist.value.trim(), d = form.date.value, box = $('#slotBox');
      if (!t || !d) { box.innerHTML = '<span class="muted">Enter therapist and date to see free slots</span>'; return; }
      const { booked = [] } = await api(`/availability?date=${d}&therapist=${encodeURIComponent(t)}`);
      const own = record && record.therapist === t && dateKey(record.date) === d ? record.slot : null;
      box.innerHTML = SLOTS.map(s => `<button type="button" class="chip ${s === form.slot.value ? 'sel' : ''}" data-slot="${s}" ${booked.includes(s) && s !== own ? 'disabled' : ''}>${s}</button>`).join('');
    };
    ['therapist', 'date'].forEach(n => form[n].addEventListener('change', () => { form.slot.value = ''; refresh(); }));
    form.therapist.addEventListener('input', () => { clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 300); });
    $('#slotBox').addEventListener('click', e => {
      if (!e.target.dataset.slot) return;
      form.slot.value = e.target.dataset.slot;
      document.querySelectorAll('#slotBox .chip').forEach(c => c.classList.toggle('sel', c === e.target));
    });
    refresh();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (state.view === 'appointments' && !data.slot) return $('#formError').textContent = 'Please pick a time slot.';
    Object.keys(data).forEach(k => data[k] === '' && delete data[k]);
    try {
      await api(cfg.endpoint + (record ? '/' + record._id : ''), { method: record ? 'PUT' : 'POST', body: JSON.stringify(data) });
      closeModal(); toast(record ? 'Changes saved' : cfg.title + ' added'); render();
    } catch (err) { $('#formError').textContent = err.message; }
  });
  const first = form.querySelector('input:not([type=hidden]), select'); if (first) first.focus();
}

/* ---------- Router ---------- */
const TITLES = {
  dashboard: ['Dashboard', 'Overview of today at your clinic'],
  patients: ['Patients', 'Click a patient to see their full profile'],
  appointments: ['Therapy Schedule', 'Book and track Panchakarma sessions'],
  plans: ['Treatment Plans', 'Plan courses of therapy for each patient'],
  therapies: ['Therapies', 'Panchakarma procedures grouped by phase']
};
async function render() {
  const v = state.view;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  $('#title').textContent = TITLES[v][0]; $('#subtitle').textContent = TITLES[v][1];
  $('#addBtn').hidden = v === 'dashboard';
  $('#addBtn').textContent = '+ ' + (v === 'appointments' ? 'Book Session' : 'Add ' + ENTITIES[v]?.title);
  $('#search').hidden = !['patients', 'therapies'].includes(v);
  content.innerHTML = '<p class="loading">Loading…</p>';
  try {
    await ({ dashboard: showDashboard, patients: showPatients, therapies: showTherapies, plans: showPlans, appointments: showAppointments })[v]();
  } catch (e) { content.innerHTML = `<div class="panel"><p class="error">⚠️ ${esc(e.message)}. Is the server/MongoDB running?</p></div>`; }
}
const go = v => { state.view = v; $('#search').value = ''; render(); };

/* ---------- Events ---------- */
$('#nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.view); });
$('#addBtn').addEventListener('click', () => openForm());
let st; $('#search').addEventListener('input', () => { clearTimeout(st); st = setTimeout(render, 300); });

async function markDone(id) {
  try { await api('/appointments/' + id, { method: 'PUT', body: JSON.stringify({ status: 'Completed' }) }); toast('Session marked as completed'); render(); }
  catch (err) { toast(err.message, true); }
}

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-quick],[data-go],[data-done],[data-pfilter],[data-afilter],[data-mode],[data-wk],[data-book],[data-bookfor],[data-edit],[data-edit-profile],[data-del],[data-profile],#emptyAdd');
  if (!t) return;
  const d = t.dataset;
  if (t.id === 'emptyAdd') return openForm();
  if (d.quick) { state.view = d.quick; await render(); return openForm(); }
  if (d.go) return go(d.go);
  if (d.done) return markDone(d.done);
  if (d.pfilter) { state.patientFilter = d.pfilter; return render(); }
  if (d.afilter) { state.apptFilter = d.afilter; return render(); }
  if (d.mode) { state.mode = d.mode; return render(); }
  if (d.wk !== undefined) { state.weekOffset = d.wk === '0' ? 0 : state.weekOffset + Number(d.wk); return render(); }
  if (d.book) { const [date, slot] = d.book.split('|'); return openForm(null, { date, slot }); }
  if (d.bookfor) { e.stopPropagation(); state.view = 'appointments'; await render(); return openForm(null, { patient: d.bookfor }); }
  if (d.editProfile) { state.view = 'patients'; return openForm(await api('/patients/' + d.editProfile)); }
  if (d.edit) { e.stopPropagation(); return openForm(state.cache.find(r => r._id === d.edit)); }
  if (d.del) {
    e.stopPropagation();
    if (!(await confirmBox('This record will be permanently deleted.'))) return;
    try { await api(ENTITIES[state.view].endpoint + '/' + d.del, { method: 'DELETE' }); toast('Deleted'); render(); }
    catch (err) { toast(err.message, true); }
    return;
  }
  if (d.profile) return showProfile(d.profile);
});

render();
