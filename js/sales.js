
function parseJalaliStr(s){
  if(!s) return null;
  var d = IRDates.parseJalali(s);
  if(d) return d;
  var t = Date.parse(s); return isNaN(t)? null : new Date(t);
}
function fmtJalaliFromG(iso){ return IRDates.formatJalaliFromGregorianStr(iso); }
// js/sales.js — Sales listing and pivots
(function(){
  function hasLocalStorage(){ try{ const k='__s__'+Date.now(); localStorage.setItem(k,'1'); localStorage.removeItem(k); return true; }catch(e){ return false; } }
  const STORAGE = hasLocalStorage()? localStorage : sessionStorage;
  const get = k => { try{ return JSON.parse(STORAGE.getItem(k)||'null'); }catch{ return null } };
  const list = k => Array.isArray(get(k)) ? get(k) : [];
  const customers = ()=> list('customers');
  function codeOfNameOrMobile(s){
    s = (s||'').trim(); if(!s) return '';
    const cs = customers();
    const f = cs.find(c=>c.name===s || c.phone===s || String(c.id)===s);
    return f? (f.code||'') : '';
  }
  const money = n => Number(n||0).toLocaleString('fa-IR');

  function parseJalaliStr(d){ if(!d) return null; const s=String(d).replace(/\//g,'-'); const t=Date.parse(IRDates.jalaliToGregorianISO(s)) || Date.parse(s); return isNaN(t)?null:new Date(t); }
  function inRange(d, a, b){ if(!d) return false; if(a&&d<a) return false; if(b&&d>b) return false; return true; }

  function collect(){
    const svcCatalog = list('servicesCatalog');
    const priceOf = (svcName)=>{
      const s=(svcCatalog||[]).find(x=>(x.name||'')===svcName)||{};
      return {base:Number(s.base||0), festival:Number(s.festival||0)};
    };
    const rows=[]; let seq=1;
    const appts = list('appointments');
    appts.forEach(a=>{
      const date = a.date || a.when || a.ts || '';
      const p = priceOf(a.service||'');
      const total = Number(a.paid ?? a.amount ?? a.price ?? p.festival || p.base || 0);
      rows.push({id:seq++, date, invoice:(a.id?'APT-'+a.id:'APT-'+seq), service:a.service||'', provider:a.provider||'', customer:a.customer||'', base:p.base||0, festival:p.festival||0, total});
    });
    const pays = list('payments');
    pays.filter(p=>(p.type||'income')==='income').forEach(p=>{
      rows.push({id:seq++, date:p.date||'', invoice:(p.id?'PAY-'+p.id:'PAY-'+seq), service:p.service||'پرداخت', provider:p.provider||'', customer:p.customer||'', base:Number(p.base||0), festival:Number(p.festival||0), total:Number(p.amount||0)});
    });
    return rows;
  }

  function apply(){
    const from = parseJalaliStr(document.getElementById('from').value);
    const to   = parseJalaliStr(document.getElementById('to').value);
    const fprov=(document.getElementById('f-provider').value||'').trim();
    const fcode=(document.getElementById('f-code')?document.getElementById('f-code').value||'':'').trim();
    const fsvc =(document.getElementById('f-service').value||'').trim();

    const all = collect().filter(r=>{
      const d = parseJalaliStr(fmtJalaliFromG(r.date||''));
      if(!inRange(d, from, to)) return false;
      if(fprov && (r.provider||'')!==fprov) return false;
      if(fsvc && (r.service||'')!==fsvc) return false;
      return true;
    });

    const count = all.length;
    const gross = all.reduce((s,r)=> s + Number(r.base||r.total||0), 0);
    const disc  = all.reduce((s,r)=> s + Math.max(0, Number(r.base||0)-Number(r.festival||0)), 0);
    const net   = all.reduce((s,r)=> s + Number(r.total||r.festival||r.base||0), 0);
    document.getElementById('kpi-count').textContent = count;
    document.getElementById('kpi-gross').textContent = money(gross);
    document.getElementById('kpi-discount').textContent = money(disc);
    document.getElementById('kpi-net').textContent = money(net);

    const tb=document.querySelector('#sales-table tbody'); tb.innerHTML='';
    all.sort((a,b)=> String(a.date).localeCompare(String(b.date)));
    all.forEach(r=>{
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${fmtJalaliFromG(r.date||'')}</td><td>${r.invoice}</td><td>${r.service||''}</td><td>${r.provider||''}</td><td>${r.customer||''}</td><td>${money(r.base)}</td><td>${money(r.festival)}</td><td>${money(r.total)}</td>`;
      tb.appendChild(tr);
    });

    const byS={}, byP={};
    all.forEach(r=>{ const s=r.service||'-'; (byS[s]=byS[s]||{c:0,n:0}).c++; byS[s].n+=Number(r.total||0);
                     const p=r.provider||'-'; (byP[p]=byP[p]||{c:0,n:0}).c++; byP[p].n+=Number(r.total||0); });
    const ps=document.querySelector('#pivot-service tbody'); ps.innerHTML='';
    Object.keys(byS).sort().forEach(k=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${k}</td><td>${byS[k].c}</td><td>${money(byS[k].n)}</td>`; ps.appendChild(tr); });
    const pp=document.querySelector('#pivot-provider tbody'); pp.innerHTML='';
    Object.keys(byP).sort().forEach(k=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${k}</td><td>${byP[k].c}</td><td>${money(byP[k].n)}</td>`; pp.appendChild(tr); });

    window.__salesRows = all;
  }

  document.getElementById('export')?.addEventListener('click', ()=>{
    const rows = [['date','invoice','service','provider','customer','base','festival','total']];
    (window.__salesRows||[]).forEach(r=> rows.push([r.date||'',r.invoice||'',r.service||'',r.provider||'',r.customer||'',r.base||0,r.festival||0,r.total||0]));
    const csv = rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(',')).join('\\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='sales.csv'; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(url); a.remove();},0);
  });

  document.getElementById('apply')?.addEventListener('click', apply);
  document.getElementById('clear')?.addEventListener('click', ()=>{
    ['from','to','f-provider','f-service'].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
    apply();
  });

  (function initRange(){
    const today=new Date(); const m=today.getMonth(); const y=today.getFullYear();
    const first=new Date(y,m,1), last=new Date(y,m+1,0);
    const toISO=d=> new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
    document.getElementById('from').value=toISO(first);
    document.getElementById('to').value=toISO(last);
  })();

  apply();
})();