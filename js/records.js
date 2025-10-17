// js/records.js — list of dossiers
(function(){
  const STORAGE = localStorage;
  function loadCustomers(){ try{ return JSON.parse(STORAGE.getItem('customers')||'[]'); }catch{ return [] } }
  function loadAppointments(){ try{ return JSON.parse(STORAGE.getItem('appointments')||'[]'); }catch{ return [] } }
  const lastVisitMap = (()=>{
    const map={}; const ap=loadAppointments();
    ap.forEach(a=>{
      const name=(a.customer||'').trim(); const d=(a.date||a.when||a.ts||'').slice(0,10);
      if(!name||!d) return;
      map[name] = map[name] && map[name] > d ? map[name] : d;
    });
    return map;
  })();

  function render(){
    const tb=document.querySelector('#rec-table tbody'); tb.innerHTML='';
    const q=(document.getElementById('q')||{value:''}).value.trim().toLowerCase();
    const list=loadCustomers();
    list.forEach(c=>{
      const hit = !q || (String(c.name||'').toLowerCase().includes(q) || String(c.phone||'').toLowerCase().includes(q) || String(c.nid||'').toLowerCase().includes(q));
      if(!hit) return;
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${c.name||''}</td><td>${c.nid||''}</td><td>${c.phone||''}</td><td>${lastVisitMap[c.name||'']||'-'}</td>
      <td><a class="btn-secondary" href="record.html?cid=${c.id}"><i class="fa-solid fa-folder-open"></i> باز کردن پرونده</a></td>`;
      tb.appendChild(tr);
    });
  }
  document.getElementById('q')?.addEventListener('input', render);
  render();
})();