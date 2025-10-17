
function parseJalaliStr(s){
  if(!s) return null;
  var d = IRDates.parseJalali(s);
  if(d) return d;
  var t = Date.parse(s); return isNaN(t)? null : new Date(t);
}
function fmtJalaliFromG(iso){ return IRDates.formatJalaliFromGregorianStr(iso); }
// js/reports.js — Financial reports
(function(){
  function hasLocalStorage(){ try{ const k='__r__'+Date.now(); localStorage.setItem(k,'1'); localStorage.removeItem(k); return true; }catch(e){ return false; } }
  const STORAGE = hasLocalStorage()? localStorage : sessionStorage;

  const get = k => { try{ return JSON.parse(STORAGE.getItem(k)||'null'); }catch{ return null } };
  const list = k => Array.isArray(get(k)) ? get(k) : [];

  // unify transactions from different sources (appointments, payments, expenses)
  function collectTransactions(){
    const tx = [];
    const appts = list('appointments');
    appts.forEach(a=>{
      // expected: {date, service, provider, customer, amount, paid, status}
      const date = a.date || a.when || a.ts || '';
      const amount = Number(a.paid ?? a.amount ?? a.price ?? 0);
      tx.push({date, type:'income', service:a.service||'', provider:a.provider||'', customer:a.customer||'', amount, status:a.status||'done'});
      // if there's prepayment field
      if (a.prepaid && Number(a.prepaid)>0){
        tx.push({date, type:'prepaid', service:a.service||'', provider:a.provider||'', customer:a.customer||'', amount:Number(a.prepaid), status:'ok'});
      }
    });

    const pays = list('payments'); // generic incomes
    pays.forEach(p=> tx.push({date:p.date||'', type:p.type||'income', service:p.service||'', provider:p.provider||'', customer:p.customer||'', amount:Number(p.amount||0), status:p.status||'ok'}));

    const expenses = list('expenses');
    expenses.forEach(e=> tx.push({date:e.date||'', type:'expense', service:e.category||'هزینه', provider:e.supplier||'', customer:'-', amount:Number(e.amount||0), status:e.status||'ok'}));

    return tx;
  }

  function parseJalaliStr(dstr){
    // allow yyyy-mm-dd or yyyy/mm/dd
    if (!dstr) return null;
    const s = String(dstr).replace(/\//g,'-');
    const t = Date.parse(IRDates.jalaliToGregorianISO(s)) || Date.parse(s);
    if (isNaN(t)) return null;
    return new Date(t);
  }

  function inRange(d, from, to){
    if (!d) return false;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  }

  function money(n){ return Number(n||0).toLocaleString('fa-IR'); }

  function apply(){
    const from = parseJalaliStr(document.getElementById('from').value);
    const to = parseJalaliStr(document.getElementById('to').value);
    const fprov = (document.getElementById('f-provider').value||'').trim();
    const fsvc  = (document.getElementById('f-service').value||'').trim();

    const all = collectTransactions().filter(t=>{
      const d = parseJalaliStr(fmtJalaliFromG(t.date||''));
      if (!inRange(d, from, to)) return false;
      if (fprov && (t.provider||'')!==fprov) return false;
      if (fsvc && (t.service||'')!==fsvc) return false;
      return true;
    });

    // KPIs
    const income  = all.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
    const prepaid = all.filter(t=>t.type==='prepaid').reduce((s,t)=>s+t.amount,0);
    const expense = all.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
    const balance = income + prepaid - expense;
    document.getElementById('kpi-income').textContent  = money(income);
    document.getElementById('kpi-prepaid').textContent = money(prepaid);
    document.getElementById('kpi-expense').textContent = money(expense);
    document.getElementById('kpi-balance').textContent = money(balance);

    // table
    const tb = document.querySelector('#tx-table tbody'); tb.innerHTML='';
    all.sort((a,b)=> String(a.date).localeCompare(String(b.date)));
    all.forEach(t=>{
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${fmtJalaliFromG(t.date||'')}</td><td>${t.type}</td><td>${t.service||''}</td><td>${t.provider||''}</td><td>${t.customer||''}</td><td>${money(t.amount)}</td><td>${t.status||''}</td>`;
      tb.appendChild(tr);
    });

    // monthly chart (last 12 months)
    drawMonthly(all);
    window.__currentTx = all; // for export
  }

  function drawMonthly(items){
    const ctx = document.getElementById('monthlyChart').getContext('2d');
    // lightweight chart w/o external libs
    const width = ctx.canvas.width, height = ctx.canvas.height;
    ctx.clearRect(0,0,width,height);
    // aggregate by YYYY-MM
    const map = {};
    items.forEach(t=>{
      if (t.type!=='income' && t.type!=='prepaid') return;
      const d = (t.date||'').slice(0,7);
      if (!d) return;
      map[d] = (map[d]||0) + Number(t.amount||0);
    });
    const labels = Object.keys(map).sort().slice(-12);
    const values = labels.map(l=>map[l]||0);
    if (!labels.length){ ctx.fillText('داده‌ای موجود نیست', 10, 20); return; }

    const pad=30;
    const max = Math.max(...values) || 1;
    const stepX = (width - pad*2) / labels.length;
    const scaleY = (height - pad*2) / max;

    // axes
    ctx.strokeStyle = '#cfe3ff';
    ctx.beginPath(); ctx.moveTo(pad,height-pad); ctx.lineTo(width-pad,height-pad); ctx.moveTo(pad,pad); ctx.lineTo(pad,height-pad); ctx.stroke();

    // bars
    values.forEach((v,i)=>{
      const x = pad + i*stepX + stepX*0.15;
      const w = stepX*0.7;
      const h = v*scaleY;
      ctx.fillStyle = '#0f6aa5';
      ctx.fillRect(x, height-pad-h, w, h);
      ctx.fillStyle = '#334';
      ctx.font = '10px Vazirmatn';
      ctx.fillText((labels[i]||'').slice(2), x, height-pad+12);
    });
  }

  // export CSV
  document.getElementById('export')?.addEventListener('click', ()=>{
    const rows = [['date','type','service','provider','customer','amount','status']];
    (window.__currentTx||[]).forEach(t=> rows.push([t.date||'',t.type||'',t.service||'',t.provider||'',t.customer||'',t.amount||0,t.status||'']));
    const csv = rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(',')).join('\\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='financial-report.csv'; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},0);
  });

  document.getElementById('apply')?.addEventListener('click', apply);
  document.getElementById('clear')?.addEventListener('click', ()=>{
    ['from','to','f-provider','f-service'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
    apply();
  });

  // init defaults: current month
  (function initRange(){
    const today = new Date(); const m = today.getMonth(); const y = today.getFullYear();
    const first = new Date(y, m, 1); const last = new Date(y, m+1, 0);
    document.getElementById('from').value = IRDates.monthRangeJalaliOf(new Date()).from;
    document.getElementById('to').value   = IRDates.monthRangeJalaliOf(new Date()).to;
  })();

  apply();
})();