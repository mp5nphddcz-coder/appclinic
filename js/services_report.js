
function parseJalaliStr(s){
  if(!s) return null;
  var d = IRDates.parseJalali(s);
  if(d) return d;
  var t = Date.parse(s); return isNaN(t)? null : new Date(t);
}
function fmtJalaliFromG(iso){ return IRDates.formatJalaliFromGregorianStr(iso); }
// js/services_report.js — Service-centric report
(function(){
  function hasLocalStorage(){ try{ const k='__sr__'+Date.now(); localStorage.setItem(k,'1'); localStorage.removeItem(k); return true; }catch(e){ return false; } }
  const STORAGE = hasLocalStorage()? localStorage : sessionStorage;
  const get = k => { try{ return JSON.parse(STORAGE.getItem(k)||'null'); }catch{ return null } };
  const list = k => Array.isArray(get(k)) ? get(k) : [];
  const money = n => Number(n||0).toLocaleString('fa-IR');

  function parseJalaliStr(d){ if(!d) return null; const s=String(d).replace(/\//g,'-'); const t=Date.parse(IRDates.jalaliToGregorianISO(s)) || Date.parse(s); return isNaN(t)?null:new Date(t); }
  function inRange(d,a,b){ if(!d) return false; if(a&&d<a) return false; if(b&&d>b) return false; return true; }

  function collect(){
    const catalog = list('servicesCatalog'); // name, base, festival
    const priceOf = (name)=>{
      const s = (catalog||[]).find(x=> (x.name||'')===name) || {};
      return {base:Number(s.base||0), festival:Number(s.festival||0)};
    };

    const rows=[];
    const appts = list('appointments');
    appts.forEach(a=>{
      const p = priceOf(a.service||'');
      const qty = Number(a.qty||a.units||1);
      const base = p.base*qty;
      const festival = (p.festival||p.base)*qty;
      const received = Number(a.paid ?? a.amount ?? a.price ?? festival || 0);
      rows.push({
        date: a.date||a.when||a.ts||'',
        service: a.service||'',
        provider: a.provider||'',
        customer: a.customer||'',
        qty, base, festival, amount: received
      });
    });
    // payments (type 'income') with service attached
    const pays = list('payments').filter(x=> (x.type||'income')==='income');
    pays.forEach(p=>{
      rows.push({
        date: p.date||'',
        service: p.service||'پرداخت',
        provider: p.provider||'',
        customer: p.customer||'',
        qty: Number(p.qty||1),
        base: Number(p.base||0),
        festival: Number(p.festival||0),
        amount: Number(p.amount||0)
      });
    });
    return rows;
  }

  function apply(){
    const from = parseJalaliStr(document.getElementById('from').value);
    const to   = parseJalaliStr(document.getElementById('to').value);
    const fprov = (document.getElementById('f-provider').value||'').trim();
    const fsvc  = (document.getElementById('f-service').value||'').trim();
    const fcust = (document.getElementById('f-customer').value||'').trim();

    const all = collect().filter(r=>{
      const d = parseJalaliStr(fmtJalaliFromG(r.date||''));
      if(!inRange(d, from, to)) return false;
      if(fprov && (r.provider||'')!==fprov) return false;
      if(fsvc && (r.service||'')!==fsvc) return false;
      if(fcust && (r.customer||'')!==fcust) return false;
      return true;
    });

    // KPIs
    const cnt = all.length;
    const rev = all.reduce((s,r)=> s + Number(r.amount||0), 0);
    const avg = cnt? rev/cnt : 0;
    const uniq = new Set(all.map(r=>r.customer||'')).size;
    setText('kpi-count', cnt);
    setText('kpi-revenue', money(rev));
    setText('kpi-avg', money(avg));
    setText('kpi-unique', uniq);

    // table
    const tb = document.querySelector('#svc-table tbody'); tb.innerHTML='';
    all.sort((a,b)=> String(a.date).localeCompare(String(b.date)));
    all.forEach(r=>{
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${fmtJalaliFromG(r.date||'')}</td><td>${r.service||''}</td><td>${r.provider||''}</td><td>${r.customer||''}</td><td>${r.qty||1}</td><td>${money(r.base)}</td><td>${money(r.festival)}</td><td>${money(r.amount)}</td>`;
      tb.appendChild(tr);
    });

    // pivots
    const pSvc = {}, pProv = {};
    all.forEach(r=>{
      const s=r.service||'-'; (pSvc[s]=pSvc[s]||{count:0,sum:0}); pSvc[s].count++; pSvc[s].sum+=Number(r.amount||0);
      const p=r.provider||'-'; (pProv[p]=pProv[p]||{count:0,sum:0}); pProv[p].count++; pProv[p].sum+=Number(r.amount||0);
    });
    const ps = document.querySelector('#pivot-service tbody'); ps.innerHTML='';
    Object.keys(pSvc).sort().forEach(k=>{
      const avg = pSvc[k].count? pSvc[k].sum/pSvc[k].count : 0;
      const tr=document.createElement('tr'); tr.innerHTML = `<td>${k}</td><td>${pSvc[k].count}</td><td>${money(avg)}</td><td>${money(pSvc[k].sum)}</td>`; ps.appendChild(tr);
    });
    const pp = document.querySelector('#pivot-provider tbody'); pp.innerHTML='';
    Object.keys(pProv).sort().forEach(k=>{
      const avg = pProv[k].count? pProv[k].sum/pProv[k].count : 0;
      const tr=document.createElement('tr'); tr.innerHTML = `<td>${k}</td><td>${pProv[k].count}</td><td>${money(avg)}</td><td>${money(pProv[k].sum)}</td>`; pp.appendChild(tr);
    });

    // daily chart (last 30 days)
    drawDaily(all);
    window.__servicesRows = all;
  }

  function setText(id, v){ const el=document.getElementById(id); if(el) el.textContent=v; }

  function drawDaily(items){
    const ctx = document.getElementById('dailyChart').getContext('2d');
    const width = ctx.canvas.width, height = ctx.canvas.height;
    ctx.clearRect(0,0,width,height);
    // map by date
    const map={};
    items.forEach(r=>{
      const d=fmtJalaliFromG(r.date||''); if(!d) return;
      map[d] = (map[d]||0) + Number(r.amount||0);
    });
    const labels = Object.keys(map).sort().slice(-30);
    const values = labels.map(k=>map[k]||0);
    if (!labels.length){ ctx.fillText('داده‌ای موجود نیست', 10, 20); return; }

    const pad=30; const max = Math.max(...values)||1;
    const stepX=(width-pad*2)/labels.length; const scaleY=(height-pad*2)/max;

    // axes
    ctx.strokeStyle='#cfe3ff';
    ctx.beginPath(); ctx.moveTo(pad,height-pad); ctx.lineTo(width-pad,height-pad); ctx.moveTo(pad,pad); ctx.lineTo(pad,height-pad); ctx.stroke();

    // line
    ctx.beginPath(); ctx.strokeStyle='#0f6aa5';
    values.forEach((v,i)=>{
      const x=pad+i*stepX; const y=height-pad-v*scaleY;
      if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    ctx.stroke();
    ctx.fillStyle='#334'; ctx.font='10px Vazirmatn';
    values.forEach((v,i)=>{ const x=pad+i*stepX; ctx.fillText((labels[i]||'').slice(5), x, height-pad+12); });
  }

  // export
  document.getElementById('export')?.addEventListener('click', ()=>{
    const rows = [['date','service','provider','customer','qty','base','festival','amount']];
    (window.__servicesRows||[]).forEach(r=> rows.push([r.date||'',r.service||'',r.provider||'',r.customer||'',r.qty||1,r.base||0,r.festival||0,r.amount||0]));
    const csv = rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(',')).join('\\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='service-report.csv'; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},0);
  });

  document.getElementById('apply')?.addEventListener('click', apply);
  document.getElementById('clear')?.addEventListener('click', ()=>{
    ['from','to','f-provider','f-service','f-customer'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
    apply();
  });

  // init: current month
  (function initRange(){
    const today = new Date(); const m=today.getMonth(); const y=today.getFullYear();
    const first=new Date(y,m,1), last=new Date(y,m+1,0);
    const f=document.getElementById('from'), t=document.getElementById('to');
    if (f) f.value = IRDates.monthRangeJalaliOf(new Date()).from;
    if (t) t.value = IRDates.monthRangeJalaliOf(new Date()).to;
  })();

  apply();
})();