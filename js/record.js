// js/record.js — single dossier (A: full, B: simple)
(function(){
  const STORAGE = localStorage;
  const qs = new URLSearchParams(location.search);
  const cid = Number(qs.get('cid')||0);

  function get(k){ try{ return JSON.parse(STORAGE.getItem(k)||'null'); }catch{ return null } }
  function set(k,v){ try{ STORAGE.setItem(k, JSON.stringify(v)); }catch{} }
  function list(k){ const v=get(k); return Array.isArray(v)?v:[] }
  function money(n){ return Number(n||0).toLocaleString('fa-IR'); }
  function byId(id){ return document.getElementById(id); }

  const customers = list('customers');
  const me = customers.find(x=> Number(x.id)===cid) || {};

  // header
  byId('rec-title').textContent = 'پرونده: ' + (me.name || ('#'+cid));

  // tabs
  document.querySelectorAll('.tab').forEach(t=> t.addEventListener('click', ()=>{
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
    t.classList.add('active');
    const sec = 'sec-'+t.dataset.sec;
    document.querySelectorAll('.section').forEach(s=> s.classList.remove('show'));
    byId(sec).classList.add('show');
  }));

  // Overview
  function renderOverview(){
    const ovinfo = byId('ov-info'); ovinfo.innerHTML='';
    const rows = [
      ['نام', me.name||''],
      ['کد ملی', me.nid||''],
      ['موبایل', me.phone||''],
      ['سال تولد', me.birthYear||''],
      ['یادداشت', me.note||'']
    ];
    rows.forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${r[0]}</td><td>${r[1]}</td>`; ovinfo.appendChild(tr); });

    const appts = list('appointments').filter(a=> (a.customer||'')===(me.name||''));
    const last = appts.map(a=> (a.date||a.when||a.ts||'').slice(0,10)).sort().slice(-1)[0] || '-';
    const total = appts.reduce((s,a)=> s + Number(a.paid ?? a.amount ?? a.price ?? 0), 0);
    const ovst = byId('ov-status'); ovst.innerHTML='';
    [['آخرین مراجعه', last], ['جمع پرداختی‌ها', money(total)]].forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML = `<td>${r[0]}</td><td>${r[1]}</td>`; ovst.appendChild(tr); });
  }

  // Medical/Facial bind
  function fillMedical(){
    const d = me.dossier||{};
    byId('f-medications').value = d.medications||'';
    byId('f-allergies').value = d.allergies||'';
    byId('f-contra').value = d.contra||'';
    byId('f-history').value = d.history||'';
    byId('f-needed').value = d.needed||'';
    byId('f-emergency').value = d.emergency||'';
    byId('f-skinType').value = me.skinType||'';
    byId('f-skinConcerns').value = me.skinConcerns||'';
    byId('f-skinContra').value = me.skinContra||'';
    byId('f-skinNotes').value = me.skinNotes||'';
  }
  byId('med-form')?.addEventListener('submit', (e)=>{
    e.preventDefault();
    const d = me.dossier||{};
    d.medications = byId('f-medications').value;
    d.allergies   = byId('f-allergies').value;
    d.contra      = byId('f-contra').value;
    d.history     = byId('f-history').value;
    d.needed      = byId('f-needed').value;
    d.emergency   = byId('f-emergency').value;
    me.dossier = d;
    me.skinType = byId('f-skinType').value;
    me.skinConcerns = byId('f-skinConcerns').value;
    me.skinContra = byId('f-skinContra').value;
    me.skinNotes = byId('f-skinNotes').value;
    // persist
    const arr = customers.map(x=> x.id===me.id ? me : x);
    set('customers', arr);
    alert('پرونده ذخیره شد.');
  });

  // Services history
  function renderServices(){
    const tb = document.querySelector('#svc-table tbody'); tb.innerHTML='';
    const appts = list('appointments').filter(a=> (a.customer||'')===(me.name||''));
    appts.sort((a,b)=> String(a.date||a.when||a.ts||'').localeCompare(String(b.date||b.when||b.ts||'')));
    appts.forEach(a=>{
      const tr=document.createElement('tr');
      const amt = Number(a.paid ?? a.amount ?? a.price ?? 0);
      tr.innerHTML = `<td>${(a.date||a.when||a.ts||'').slice(0,10)}</td><td>${a.service||''}</td><td>${a.provider||''}</td><td>${a.qty||a.units||1}</td><td>${money(amt)}</td><td>${a.note||''}</td>`;
      tb.appendChild(tr);
    });
  }

  // Financial
  function renderFinancial(){
    const pays = list('payments').filter(p=> (p.customer||'')===(me.name||''));
    const tb = document.querySelector('#pay-table tbody'); tb.innerHTML='';
    pays.sort((a,b)=> String(a.date).localeCompare(String(b.date)));
    pays.forEach(p=>{
      const tr=document.createElement('tr'); tr.innerHTML = `<td>${(p.date||'').slice(0,10)}</td><td>${p.service||p.desc||'-'}</td><td>${money(p.amount||0)}</td><td>${p.status||'ok'}</td>`; tb.appendChild(tr);
    });
    const inst = list('installmentsContracts').filter(c=> Number(c.customerId)===Number(me.id));
    const ti = document.querySelector('#inst-table tbody'); ti.innerHTML='';
    inst.forEach(c=>{
      const st = (c.remaining||0)<=0.001 ? 'تسویه' : 'فعال';
      const tr=document.createElement('tr'); tr.innerHTML = `<td>${c.code}</td><td>${money(c.remaining||0)}</td><td>${money(c.installment||0)}</td><td>${c.months||0}</td><td>${st}</td>`; ti.appendChild(tr);
    });
  }

  // Files / Photos
  function renderPhotos(){
    const grid = byId('photo-grid'); grid.innerHTML='';
    const pics = (me.photos||[]);
    pics.forEach((p,i)=>{
      const div=document.createElement('div'); div.className='photo-card';
      div.innerHTML = `<img src="${p.url}" style="width:100%;height:auto"><div class="muted">${p.label||''}</div>`;
      grid.appendChild(div);
    });
  }
  byId('photo-form')?.addEventListener('submit', (e)=>{
    e.preventDefault();
    const files = byId('photo-input').files;
    const label = byId('photo-label').value;
    if(!files||!files.length) return;
    me.photos = me.photos||[];
    Array.from(files).forEach(f=>{
      const url = URL.createObjectURL(f); me.photos.push({url, label});
    });
    const arr = customers.map(x=> x.id===me.id ? me : x);
    set('customers', arr);
    renderPhotos();
    e.target.reset();
  });

  // Notes
  function renderNotes(){
    const tb = document.querySelector('#note-table tbody'); tb.innerHTML='';
    (me.notes||[]).slice().reverse().forEach(n=>{
      const tr=document.createElement('tr'); tr.innerHTML = `<td>${(n.date||'').slice(0,16).replace('T',' ')}</td><td>${n.text||''}</td>`; tb.appendChild(tr);
    });
  }
  byId('note-form')?.addEventListener('submit', (e)=>{
    e.preventDefault();
    const txt = byId('note-text').value.trim(); if(!txt) return;
    me.notes = me.notes||[]; me.notes.push({date:new Date().toISOString(), text:txt});
    const arr = customers.map(x=> x.id===me.id ? me : x); set('customers', arr);
    renderNotes(); e.target.reset();
  });

  // View toggle (A/B)
  let simple=false;
  byId('toggleView')?.addEventListener('click', ()=>{
    simple = !simple;
    byId('toggleView').textContent = simple ? 'نمای کامل' : 'نمای ساده';
    document.querySelectorAll('.tabs,.section').forEach(el=> el.style.display = simple ? '' : '');
    // In simple view, show only overview + services table; hide medical, financial, files, notes
    ['sec-medical','sec-financial','sec-files','sec-notes'].forEach(id=>{
      const el = byId(id); if (el) el.style.display = simple ? 'none' : '';
    });
  });

  // Print
  byId('printRec')?.addEventListener('click', ()=> window.print());

  // Initialize
  renderOverview();
  fillMedical();
  renderServices();
  renderFinancial();
  renderPhotos();
  renderNotes();
})();