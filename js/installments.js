// js/installments.js — Installment contracts
(function(){
  function hasLocalStorage(){ try{ const k='__i__'+Date.now(); localStorage.setItem(k,'1'); localStorage.removeItem(k); return true; }catch(e){ return false; } }
  const STORAGE = hasLocalStorage()? localStorage : sessionStorage;
  const get = k => { try{ return JSON.parse(STORAGE.getItem(k)||'null'); }catch{ return null } };
  const set = (k,v) => { try{ STORAGE.setItem(k, JSON.stringify(v)); }catch{} };
  const list = k => Array.isArray(get(k)) ? get(k) : [];
  const money = n => Number(n||0).toLocaleString('fa-IR');
  const clamp = (v,min,max)=> Math.min(max, Math.max(min, Number(v||0)));

  function loadCustomers(){ return list('customers'); }

  function pmnt(P, r, n){
    // annuity payment for reducing balance; r is monthly rate (e.g., 0.03). Handles r=0.
    r = Number(r||0);
    n = Number(n||0);
    if (n<=0) return 0;
    if (r===0) return P/n;
    return P * r / (1 - Math.pow(1+r, -n));
  }

  function addMonths(d, m){
    const dt = new Date(d.getTime());
    dt.setMonth(dt.getMonth() + m);
    return dt;
  }
  function fmtDateISO(d){ return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10); }

  function computePreview(){
    const principal = Number(document.getElementById('inst-principal').value||0);
    const down = Number(document.getElementById('inst-down').value||0);
    const rate = clamp(document.getElementById('inst-rate').value, 0, 6) / 100;
    const months = Number(document.getElementById('inst-months').value||0);
    const pv = Math.max(0, principal - down);
    const pay = pmnt(pv, rate, months);
    const total = pay*months;
    const interest = Math.max(0, total - pv);
    setText('k-principal', money(pv));
    setText('k-payment', money(pay));
    setText('k-interest', money(interest));
    setText('k-total', money(total));
  }
  function setText(id,v){ const el=document.getElementById(id); if(el) el.textContent=v; }

  // populate customers in select
  function fillCustomerSelect(){
    const sel = document.getElementById('inst-customer');
    sel.innerHTML = '<option value="">انتخاب...</option>';
    loadCustomers().forEach(c=>{
      const opt=document.createElement('option');
      opt.value=c.id; opt.textContent=(c.name||('#'+c.id)) + (c.code? ' — کد '+c.code : ''); opt.dataset.code = c.code||'';
      sel.appendChild(opt);
    });
  }

  // create schedule
  function buildSchedule(pv, rate, months, start){
    const pay = pmnt(pv, rate, months);
    const sch = [];
    let bal = pv;
    for (let i=1;i<=months;i++){
      const interest = +(bal * rate).toFixed(2);
      const principal = +(pay - interest).toFixed(2);
      bal = +(bal - principal);
      const due = addMonths(start, i-1);
      sch.push({i, due: fmtDateISO(due), principal, interest, total: +(principal+interest).toFixed(2), paid:false, paidAmount:0, paidDate:null});
      if (bal<1e-6) bal = 0;
    }
    return {sch, pay};
  }

  function collectContracts(){ return list('installmentsContracts'); }
  function saveContracts(arr){ set('installmentsContracts', arr); }

  // render table
  function render(){
    const tb = document.querySelector('#inst-table tbody'); if (!tb) return;
    const q = (document.getElementById('q')||{value:''}).value.trim().toLowerCase();
    const st = (document.getElementById('status')||{value:''}).value;
    const rows = collectContracts();
    tb.innerHTML='';
    rows.forEach(r=>{
      const text = (r.customerName||'')+' '+(r.service||'')+' '+(r.code||'');
      if (q && !text.toLowerCase().includes(q)) return;
      const status = contractStatus(r);
      if (st && status!==st) return;
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${r.code}</td><td>${r.customerName||''}</td><td>${r.service||''}</td><td>${money(r.remaining||0)}</td><td>${money(r.installment||0)}</td><td>${r.months}</td><td>${(r.rate*100).toFixed(2)}%</td><td>${r.startDate||''}</td><td><span class="badge">${statusLabel(status)}</span></td><td><button class="view" data-id="${r.id}"><i class="fa-solid fa-list"></i></button></td>`;
      tb.appendChild(tr);
    });
  }

  function statusLabel(s){ return s==='active'?'فعال': s==='closed'?'تسویه شده': s==='overdue'?'معوق': s; }

  function contractStatus(c){
    const anyOverdue = (c.schedule||[]).some(x=> !x.paid && new Date(x.due) < new Date());
    const remaining = Number(c.remaining||0);
    if (remaining<=0.001) return 'closed';
    if (anyOverdue) return 'overdue';
    return 'active';
  }

  // open modal + schedule rendering
  function openContract(id){
    const arr = collectContracts();
    const c = arr.find(x=>x.id===id); if (!c) return;
    document.getElementById('inst-meta').textContent = `قرارداد ${c.code} — ${c.customerName} — ${c.service} — مانده: ${money(c.remaining)} — قسط: ${money(c.installment)}`;
    const tb = document.querySelector('#sch-table tbody'); tb.innerHTML='';
    (c.schedule||[]).forEach((s,idx)=>{
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${s.i}</td><td>${IRDates.formatJalaliFromGregorianStr(s.due)}</td><td>${money(s.principal)}</td><td>${money(s.interest)}</td><td>${money(s.total)}</td><td>${money(s.paidAmount||0)}</td><td>${s.paid?'پرداخت شده':'باز'}</td><td>${s.paid?'':'<button class="pay" data-id="'+c.id+'" data-i="'+idx+'"><i class="fa-solid fa-circle-check"></i> دریافت قسط</button>'}</td>`;
      tb.appendChild(tr);
    });
    const modal = document.getElementById('inst-modal'); modal.classList.add('show');
    modal.querySelector('[data-close]')?.addEventListener('click', ()=> modal.classList.remove('show'));
    tb.addEventListener('click', (e)=>{
      const b = e.target.closest('button.pay'); if(!b) return;
      const cid = Number(b.dataset.id), i = Number(b.dataset.i);
      receiveInstallment(cid, i);
    }, {once:false});
  }

  function receiveInstallment(contractId, idx){
    const arr = collectContracts();
    const c = arr.find(x=>x.id===contractId); if (!c) return;
    const s = c.schedule[idx]; if (!s || s.paid) return;
    s.paid = true; s.paidAmount = s.total; s.paidDate = new Date().toISOString().slice(0,10);
    c.remaining = Math.max(0, Number(c.remaining||0) - Number(s.principal||0));
    // persist and re-render modal & table
    saveContracts(arr);
    openContract(contractId);
    render();
  }

  // form submit
  document.getElementById('inst-form')?.addEventListener('submit', (e)=>{
    e.preventDefault();
    const customerId = Number((document.getElementById('inst-customer')||{}).value||0);
    if (!customerId){ alert('مشتری را انتخاب کنید'); return; }
    const customers = loadCustomers();
    const cust = customers.find(c=> Number(c.id)===customerId);
    const service = (document.getElementById('inst-service')||{}).value||'';
    const principal = Number((document.getElementById('inst-principal')||{}).value||0);
    const down = Number((document.getElementById('inst-down')||{}).value||0);
    let rate = Number((document.getElementById('inst-rate')||{}).value||0);
    if (rate>6){ alert('سود ماهانه حداکثر ۶٪ است'); rate=6; }
    const months = Number((document.getElementById('inst-months')||{}).value||0);
    const startJ = (document.getElementById('inst-start')||{}).value; const startStr = IRDates.jalaliToGregorianISO(startJ);
    if (!startStr){ alert('تاریخ شروع را وارد کنید'); return; }
    const start = new Date(startStr);
    const pv = Math.max(0, principal - down);
    const r = (rate/100);
    const {sch, pay} = buildSchedule(pv, r, months, start);

    const arr = collectContracts();
    const id = Date.now(); const code = 'CNT-'+id;
    const remaining = sch.filter(x=>!x.paid).reduce((s,x)=> s + x.principal, 0);
    const obj = {
      id, code, customerId, customerName: (cust?.name||('#'+customerId)), service,
      principal, down, rate:r, months, startDate: startStr,
      installment: pay, schedule: sch, remaining
    };
    arr.push(obj); saveContracts(arr);
    (e.target).reset();
    computePreview();
    render();
    alert('قرارداد ثبت شد.');
  });

  // list handlers
  document.getElementById('inst-table')?.addEventListener('click', (e)=>{
    const b = e.target.closest('button.view'); if(!b) return;
    openContract(Number(b.dataset.id));
  });

  // cards preview handlers
  ['inst-principal','inst-down','inst-rate','inst-months'].forEach(id=>{
    document.getElementById(id)?.addEventListener('input', computePreview);
  });

  // Search/filter
  document.getElementById('q')?.addEventListener('input', render);
  document.getElementById('status')?.addEventListener('change', render);

  // export
  document.getElementById('export')?.addEventListener('click', ()=>{
    const arr = collectContracts();
    const rows = [['code','customer','service','remaining','installment','months','rate','start']];
    arr.forEach(c => rows.push([c.code,c.customerName||'',c.service||'',c.remaining||0,c.installment||0,c.months||0,(c.rate||0)*100,c.startDate||'']));
    const csv = rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(',')).join('\\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='installments.csv'; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},0);
  });

  // init
  fillCustomerSelect();
  computePreview();
  render();

})();