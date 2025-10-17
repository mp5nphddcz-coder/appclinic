
// core.js — shared helpers + global search & quick-edit
(function(){
  const S = window.localStorage;
  function Jget(k){ try{ return JSON.parse(S.getItem(k)||'[]'); }catch(e){ return []; } }
  function Jset(k,v){ try{ S.setItem(k, JSON.stringify(v)); }catch(e){} }
  function nextCustomerCode(){
    try{
      const k='customerCodeSeq';
      const seq = Number(S.getItem(k) || '1');
      S.setItem(k, String(seq + 1));
      return String(seq);
    }catch(e){ return String(Date.now()); }
  }
  function loadCustomers(){ return Jget('customers'); }
  function saveCustomers(v){ Jset('customers', v); }
  function byMobile(m){ return loadCustomers().find(c=> (c.phone||'').replace(/\s+/g,'')===String(m).replace(/\s+/g,'')); }
  function byNationalId(n){ return loadCustomers().find(c=> String(c.nationalId||'')===String(n)); }
  function byCode(c){ return loadCustomers().find(x=> String(x.code||'')===String(c)); }
  function codeExists(c, excludeId){ return loadCustomers().some(x=> String(x.code)===String(c) && String(x.id)!==String(excludeId||'')); }
  function propagateCustomerCodeChange(customerId, oldCode, newCode){
    if (!newCode || newCode===oldCode) return;
    ['appointments','serviceLogs','payments','installments','accountingEntries','sales']
      .forEach(k=>{
        const arr = Jget(k);
        let changed=false;
        arr.forEach(o=>{
          if (String(o.customerId||'')===String(customerId) || String(o.code||'')===String(oldCode)){
            o.code = newCode; changed=true;
          }
        });
        if (changed) Jset(k, arr);
      });
  }
  // Create or get customer by key fields
  function getOrCreateCustomer({name, mobile, nationalId, code}){
    let c = null;
    if (mobile) c = byMobile(mobile);
    if (!c && nationalId) c = byNationalId(nationalId);
    if (!c && name && /^\d+$/.test(name)) c = byCode(name);
    if (c) return c;
    const list = loadCustomers();
    const id = Date.now();
    let c = (code||'').trim();
    if (c){ if (codeExists(c)) { throw new Error('DUPLICATE_CODE'); } }
    if (!c){ c = nextCustomerCode(); while(codeExists(c)) c = nextCustomerCode(); }
    const item = { id, code: c, name: name||'', phone: mobile||'', nationalId: nationalId||'', createdAt: new Date().toISOString() };
    list.push(item); saveCustomers(list);
    return item;
  }
  // Expose
  window.CORE = {
    nextCustomerCode, loadCustomers, saveCustomers, getOrCreateCustomer,
    propagateCustomerCodeChange, codeExists, byCode
  };
})();

// Global Search UI + Quick Edit Modal
(function(){
  function ensureUI(){
    if (document.getElementById('global-search-wrap')) return;
    const bar = document.createElement('div');
    bar.id = 'global-search-wrap';
    bar.innerHTML = `
      <style>
        #global-search-wrap{ position:relative; }
        #global-search{ width: min(420px, 60vw); max-width: 420px; padding:.45rem .6rem; border:1px solid #d8e2ee; border-radius:8px; font-family: inherit; font-size:.95rem; }
        @media (max-width: 768px){
          #global-search{ width: 52vw; }
        }
        /* Modal */
        #cust-modal{ position:fixed; inset:0; background:rgba(0,0,0,.35); display:none; align-items:center; justify-content:center; z-index:9999; }
        #cust-card{ width:min(740px, 92vw); background:#fff; border-radius:12px; padding:1rem; box-shadow:0 10px 40px rgba(0,0,0,.15); }
        #cust-card h3{ margin:0 0 .7rem 0; }
        #cust-card .grid{ display:grid; grid-template-columns: repeat(2, 1fr); gap:.6rem; }
        #cust-card label{ display:flex; flex-direction:column; gap:.3rem; font-size:.9rem; }
        #cust-card input, #cust-card textarea, #cust-card select{ padding:.45rem .6rem; border:1px solid #d8e2ee; border-radius:8px; font-family: inherit; }
        #cust-card .actions{ display:flex; gap:.5rem; flex-wrap:wrap; margin-top:.7rem; }
        @media (max-width: 680px){
          #cust-card .grid{ grid-template-columns: 1fr; }
        }
      </style>
      <input id="global-search" placeholder="جستجو: کُد / موبایل / نام">
      <div id="cust-modal"><div id="cust-card">
        <h3>خلاصه مشتری</h3>
        <div class="grid">
          <label>نام<input id="q_name"></label>
          <label>کُد<input id="q_code"></label>
          <label>موبایل<input id="q_mobile" inputmode="tel"></label>
          <label>سال تولد<input id="q_birth" type="number" min="1200" max="1500"></label>
          <label style="grid-column: 1/-1">یادداشت<textarea id="q_note"></textarea></label>
        </div>
        <div class="actions">
          <button id="q_save" class="btn-primary" type="button">ذخیره</button>
          <button id="q_appts" class="btn-primary" type="button">نوبت‌ها</button>
          <button id="q_install" class="btn-primary" type="button">فروش اقساطی</button>
          <button id="q_sales" class="btn-primary" type="button">فروش</button>
          <button id="q_close" class="btn-primary" type="button">بستن</button>
        </div>
      </div></div>
    `;
    const host = document.querySelector('.top-nav') || document.body;
    host.appendChild(bar);
    // events
    const input = bar.querySelector('#global-search');
    input.addEventListener('keydown', function(e){
      if (e.key==='Enter'){ openFor(input.value.trim()); }
    });
    bar.querySelector('#q_close').addEventListener('click', ()=> modal(false));
    bar.querySelector('#q_save').addEventListener('click', saveQuickEdit);
    bar.querySelector('#q_appts').addEventListener('click', ()=> location.href='appointments.html');
    bar.querySelector('#q_install').addEventListener('click', ()=> location.href='installments.html');
    bar.querySelector('#q_sales').addEventListener('click', ()=> location.href='sales.html');
  }
  function modal(show){ document.getElementById('cust-modal').style.display = show ? 'flex' : 'none'; }
  function openFor(q){
    const list = CORE.loadCustomers();
    let c = null;
    if (!q){ alert('کُد، موبایل یا نام را وارد کنید'); return; }
    c = list.find(x=> String(x.code||'')===q) ||
        list.find(x=> String((x.phone||'').replace(/\s+/g,''))===q.replace(/\s+/g,'')) ||
        list.find(x=> (x.name||'').includes(q));
    if (!c){ alert('مشتری یافت نشد'); return; }
    // fill form
    document.getElementById('q_name').value = c.name||'';
    document.getElementById('q_code').value = c.code||'';
    document.getElementById('q_mobile').value = c.phone||'';
    document.getElementById('q_birth').value = c.birthYear||'';
    document.getElementById('q_note').value = c.note||'';
    document.getElementById('cust-card').dataset.id = c.id;
    modal(true);
  }
  function saveQuickEdit(){
    const id = document.getElementById('cust-card').dataset.id;
    const list = CORE.loadCustomers();
    const c = list.find(x=> String(x.id)===String(id));
    if (!c) return;
    const newName = document.getElementById('q_name').value.trim();
    const newCode = document.getElementById('q_code').value.trim();
    const newPhone = document.getElementById('q_mobile').value.trim();
    const newBirth = document.getElementById('q_birth').value.trim();
    const newNote = document.getElementById('q_note').value.trim();
    // code uniqueness
    if (newCode && CORE.codeExists(newCode, c.id)){ alert('این کُد قبلاً استفاده شده است.'); return; }
    const oldCode = c.code||'';
    c.name=newName; c.phone=newPhone; c.birthYear=Number(newBirth||0)||''; c.note=newNote;
    if (newCode && newCode!==oldCode){
      c.code = newCode;
      CORE.saveCustomers(list);
      CORE.propagateCustomerCodeChange(c.id, oldCode, newCode);
    }else{
      CORE.saveCustomers(list);
    }
    alert('ذخیره شد'); modal(false);
  }
  document.addEventListener('DOMContentLoaded', ensureUI);
  window.__openCustomerQuickView = openFor;
})();
