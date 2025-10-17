
// js/customers.js — Customers CRUD with LocalStorage
(function(){
  // Storage fallback banner
  function hasLocalStorage(){ try{ const k='__t__'+Date.now(); localStorage.setItem(k,'1'); localStorage.removeItem(k); return true; }catch(e){ return false; } }
  const STORAGE = hasLocalStorage()? localStorage : sessionStorage;
  if (!hasLocalStorage()){
    const b=document.getElementById('storage-banner'); if (b) b.style.display='block';
  }

  // Helpers
  function loadArray(key){ try{ return JSON.parse(STORAGE.getItem(key)||'[]'); }catch{ return []; } }
  function saveArray(key, arr){ try{ STORAGE.setItem(key, JSON.stringify(arr)); }catch{} }
  function customerByCode(code){ return loadCustomers().find(c=>String(c.code)===String(code)); }
  function customerById(id){ return loadCustomers().find(c=>String(c.id)===String(id)); }

  function propagateCustomerCodeChange(customerId, oldCode, newCode){
    if (!newCode || newCode===oldCode) return;
    const keys = ['appointments','serviceLogs','payments','installments'];
    keys.forEach(k=>{
      const arr = loadArray(k);
      let changed=false;
      arr.forEach(o=>{
        if (String(o.customerId||'')===String(customerId) || String(o.code||'')===String(oldCode)){
          o.code = newCode;
          changed=true;
        }
      });
      if (changed) saveArray(k, arr);
    });
  }

  function nextCustomerCode(){
    try{
      const k='customerCodeSeq';
      const seq = Number(STORAGE.getItem(k) || '1');
      STORAGE.setItem(k, String(seq + 1));
      return String(seq);
    }catch(e){ return String(Date.now()); }
  }
  function loadCustomers(){ try{ return JSON.parse(STORAGE.getItem('customers')||'[]'); }catch{ return [] } }
  function saveCustomers(list){ try{ STORAGE.setItem('customers', JSON.stringify(list)); }catch{} }

  function fmtMoney(n){ n = Number(n||0); return n.toLocaleString('fa-IR'); }

  // Render customers table
  function render(){
    const tb = document.querySelector('#customer-table tbody'); if (!tb) return;
    tb.innerHTML = '';
    const q = (document.getElementById('q')||{value:''}).value.trim().toLowerCase();
    const hasPhotos = (document.getElementById('hasPhotos')||{value:''}).value;
    const list = loadCustomers();

    list.forEach(c=>{
      const hit = !q || (String(c.name||'').toLowerCase().includes(q) || String(c.phone||'').toLowerCase().includes(q) || String(c.nid||'').toLowerCase().includes(q));
      if (!hit) return;
      if (hasPhotos==='yes' && !(c.photos&&c.photos.length)) return;
      if (hasPhotos==='no'  && (c.photos&&c.photos.length)) return;

      const tr=document.createElement('tr');
      tr.innerHTML = `
        <td>${c.name||''}</td>
        <td>${c.nid||''}</td>
        <td>${c.phone||''}</td>
        <td>${c.birthYear||''}</td>
        <td>${c.note||''}</td>
        <td>
          <button class="edit" data-id="${c.id}" title="ویرایش"><i class="fa-solid fa-pen"></i></button>
          <button class="services" data-id="${c.id}" title="سوابق خدمات"><i class="fa-solid fa-briefcase-medical"></i></button>
          <button class="record" data-id="${c.id}" title="پرونده"><i class="fa-solid fa-folder-open"></i></button>
        <button class="photos" data-id="${c.id}" title="تصاویر"><i class="fa-solid fa-image"></i></button>
          <button class="delete" data-id="${c.id}" title="حذف"><i class="fa-solid fa-trash"></i></button>
        </td>`;
      tb.appendChild(tr);
    });
  }

  // Fill form for edit
  function fillForm(c){
    document.getElementById('name').value = c.name||'';
    (document.getElementById('nid')||{}).value = c.nid||'';
    document.getElementById('phone').value = c.phone||'';
    (document.getElementById('birthYear')||{}).value = c.birthYear||'';
    (document.getElementById('note')||{}).value = c.note||'';
  }

  // Form submit (create/update)
  let editingId = null;
  document.getElementById('customer-form')?.addEventListener('submit', (e)=>{
    e.preventDefault();
    const name = document.getElementById('name').value.trim();
    const nid = (document.getElementById('nid')||{}).value?.trim()||'';
    const phone = document.getElementById('phone').value.trim();
    const birthYear = (document.getElementById('birthYear')||{}).value?.trim()||'';
    const note = (document.getElementById('note')||{}).value||'';
    if (!name){ alert('نام الزامی است'); return; }

    const list = loadCustomers();
    const base = editingId ? (list.find(x=>x.id===editingId)||{}) : {};
    const item = Object.assign({}, base, {
      id: editingId || Date.now(),
      name, nid, phone, birthYear, note
    });
    
    
    // --- Customer code handling ---
    (function(){
      const codeInput = document.getElementById('code');
      const provided = (codeInput && codeInput.value.trim()) || '';
      const all = loadCustomers();
      function codeExists(c){ return all.some(x => String(x.code)===String(c) && String(x.id)!==String(item.id||'')); }
      let oldCode = item.code || '';
      if (editingId){
        // editing existing
        if (provided && provided !== oldCode){
          if (codeExists(provided)){ alert('این کُد قبلاً استفاده شده است.'); throw new Error('duplicate code'); }
          item.code = provided;
          propagateCustomerCodeChange(editingId, oldCode, provided);
        } else if (!oldCode){
          // if somehow had no code, assign sequential
          let c = nextCustomerCode(); while(codeExists(c)) c = nextCustomerCode();
          item.code = c;
        }
      } else {
        // new customer
        let c = provided || nextCustomerCode();
        while(codeExists(c)) c = nextCustomerCode();
        item.code = c;
      }
    })();
// Assign sequential code starting at 1 (stored in STORAGE) if code is missing
    if (!item.code){ item.code = nextCustomerCode(); }
    const idx = list.findIndex(x=>x.id===item.id);
    if (idx>=0) list[idx]=item; else list.push(item);
    saveCustomers(list);
    editingId=null;
    (e.target).reset();
    render();
  });

  // Table actions
  document.getElementById('customer-table')?.addEventListener('click', (e)=>{
    const btn = e.target.closest('button'); if(!btn) return;
    const id = Number(btn.dataset.id);
    const list = loadCustomers();
    const c = list.find(x=>x.id===id);
    if (btn.classList.contains('delete')){
      if(!confirm('حذف مشتری؟')) return;
      saveCustomers(list.filter(x=>x.id!==id));
      render();
      return;
    }
    if (btn.classList.contains('edit')){
      editingId = id; fillForm(c);
      window.scrollTo({top:0,behavior:'smooth'});
      return;
    }
    if (btn.classList.contains('record')){ window.location.href = 'record.html?cid='+id; return; }
    if (btn.classList.contains('services')){
      openServicesModal(c);
      return;
    }
    if (btn.classList.contains('photos')){
      openPhotosModal(c);
      return;
    }
  });

  // Search & filters
  document.getElementById('q')?.addEventListener('input', render);
  document.getElementById('hasPhotos')?.addEventListener('change', render);

  // --- Services modal (basic, stored per-customer) ---
  function saveCustomersAndRerender(list){ saveCustomers(list); render(); }

  function openServicesModal(c){
    const modal = document.getElementById('services-modal'); if (!modal) return;
    modal.classList.add('show');
    const title = document.getElementById('services-title'); if (title) title.textContent = `سوابق خدمات — ${c.name||''}`;
    const tb = document.querySelector('#services-table tbody'); if (tb) tb.innerHTML='';
    const recs = (c.services||[]);
    recs.forEach((r,i)=>{
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${r.date||''}</td><td>${r.type||''}</td><td>${r.area||''}</td><td>${r.qty||''}</td><td>${r.price||''}</td><td>${r.provider||''}</td><td>${r.follow||''}</td><td>${r.outcome||''}</td>
      <td><button data-i="${i}" class="del-svc"><i class="fa-solid fa-trash"></i></button></td>`;
      tb.appendChild(tr);
    });

    const form = document.getElementById('service-form');
    form.onsubmit = (ev)=>{
      ev.preventDefault();
      const r = {
        date: document.getElementById('svc-date').value,
        type: document.getElementById('svc-type').value,
        area: document.getElementById('svc-area').value,
        qty: Number(document.getElementById('svc-qty').value||0),
        price: Number(document.getElementById('svc-price').value||0),
        provider: document.getElementById('svc-provider').value,
        follow: document.getElementById('svc-follow').value,
        outcome: document.getElementById('svc-outcome').value
      };
      const list = loadCustomers();
      const me = list.find(x=>x.id===c.id);
      me.services = me.services || [];
      me.services.push(r);
      saveCustomersAndRerender(list);
      openServicesModal(me); // refresh
      form.reset();
    };

    tb?.addEventListener('click', (ev)=>{
      const b = ev.target.closest('button.del-svc'); if(!b) return;
      const idx = Number(b.dataset.i);
      const list = loadCustomers();
      const me = list.find(x=>x.id===c.id);
      me.services.splice(idx,1);
      saveCustomersAndRerender(list);
      openServicesModal(me);
    });

    modal.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>modal.classList.remove('show'));
  }

  // --- Photos modal (basic local URLs) ---
  function openPhotosModal(c){
    const modal = document.getElementById('photos-modal'); if (!modal) return;
    modal.classList.add('show');
    const grid = document.getElementById('photo-grid'); if (grid) grid.innerHTML='';
    const pics = (c.photos||[]);
    pics.forEach((p,i)=>{
      const div=document.createElement('div'); div.className='photo-card';
      div.innerHTML = `<img src="${p.url}" alt=""><div class="photo-meta"><span>${p.label||''}</span><button data-i="${i}" class="del-photo"><i class="fa-solid fa-trash"></i></button></div>`;
      grid.appendChild(div);
    });

    const form = document.getElementById('photo-form');
    form.onsubmit = (ev)=>{
      ev.preventDefault();
      const files = document.getElementById('photo-input').files;
      const label = document.getElementById('photo-label').value;
      if (!files || !files.length) return;
      const list = loadCustomers(); const me = list.find(x=>x.id===c.id);
      me.photos = me.photos || [];
      Array.from(files).forEach(f=>{
        const url = URL.createObjectURL(f);
        me.photos.push({url, label});
      });
      saveCustomersAndRerender(list);
      openPhotosModal(me);
      form.reset();
    };

    grid?.addEventListener('click', (ev)=>{
      const b = ev.target.closest('button.del-photo'); if (!b) return;
      const i = Number(b.dataset.i);
      const list = loadCustomers(); const me = list.find(x=>x.id===c.id);
      me.photos.splice(i,1);
      saveCustomersAndRerender(list);
      openPhotosModal(me);
    });

    modal.querySelectorAll('[data-close]').forEach(el=>el.onclick=()=>modal.classList.remove('show'));
  }

  // Import/Export
  document.getElementById('export-json')?.addEventListener('click', ()=>{
    const blob = new Blob([JSON.stringify(loadCustomers(), null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='customers.json'; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},0);
  });
  document.getElementById('export-csv')?.addEventListener('click', ()=>{
    const rows = [['نام','کدملی','موبایل','سال تولد','توضیحات']];
    loadCustomers().forEach(c=> rows.push([c.name||'', c.nid||'', c.phone||'', c.birthYear||'', c.note||'']));
    const csv = rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='customers.csv'; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},0);
  });
  document.getElementById('import-json')?.addEventListener('change', async (e)=>{
    const f=e.target.files&&e.target.files[0]; if(!f) return;
    try{ const txt=await f.text(); const arr=JSON.parse(txt); if(Array.isArray(arr)) saveCustomers(arr); render(); alert('وارد شد.'); }catch(err){ alert('ورود ناموفق: '+err.message); } finally{ e.target.value=''; }
  });

  // Init
  render();
})();
