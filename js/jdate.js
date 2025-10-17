
// jdate.js - very light Persian datepicker for inputs with .jdate
(function(){
  function createPicker(input){
    let wrap=document.createElement('div');
    wrap.className='jdp-wrap';
    wrap.style.position='absolute'; wrap.style.zIndex=1000;
    wrap.style.background='#fff'; wrap.style.border='1px solid #e5edf5'; wrap.style.borderRadius='8px';
    wrap.style.boxShadow='0 10px 24px rgba(0,0,0,.08)'; wrap.style.padding='.4rem';
    document.body.appendChild(wrap);

    function place(){
      const r=input.getBoundingClientRect();
      wrap.style.top = (window.scrollY + r.bottom + 4)+'px';
      wrap.style.left= (window.scrollX + r.right - 260)+'px';
      wrap.style.width='260px';
    }
    place(); window.addEventListener('scroll', place, {passive:true}); window.addEventListener('resize', place);

    let viewDate = input.value && IRDates.parseJalali(input.value) ? input.value : IRDates.todayJalali();
    function render(){
      const p = viewDate.split('-'); let jy=+p[0], jm=+p[1];
      const head=document.createElement('div');
      head.style.display='flex'; head.style.justifyContent='space-between'; head.style.alignItems='center';
      head.innerHTML = `<button class="prev">‹</button><div>${jy} / ${jm.toString().padStart(2,'0')}</div><button class="next">›</button>`;
      const grid=document.createElement('div');
      grid.style.display='grid'; grid.style.gridTemplateColumns='repeat(7,1fr)'; grid.style.gap='.2rem'; grid.style.marginTop='.3rem';
      const names=['ش','ی','د','س','چ','پ','ج']; names.forEach(n=>{ const d=document.createElement('div'); d.style.textAlign='center'; d.style.fontWeight='700'; d.textContent=n; grid.appendChild(d); });
      // build days by converting jalali first of month to gregorian weekday
      const g = IRDates.toGregorian(jy,jm,1);
      const first = new Date(Date.parse(`${g.gy}-${String(g.gm).padStart(2,'0')}-${String(g.gd).padStart(2,'0')}`));
      let w = (first.getDay()+1)%7; // make Saturday=0
      for(let i=0;i<w;i++){ const e=document.createElement('div'); e.textContent=''; grid.appendChild(e); }
      const maxDay = jm<=6?31:(jm<=11?30:31);
      for(let d=1; d<=maxDay; d++){
        const b=document.createElement('button'); b.textContent=d; b.style.padding='.3rem'; b.style.textAlign='center';
        b.addEventListener('click', ()=>{ input.value = `${jy}-${String(jm).padStart(2,'0')}-${String(d).padStart(2,'0')}`; close(); input.dispatchEvent(new Event('change')); });
        grid.appendChild(b);
      }
      wrap.innerHTML=''; wrap.appendChild(head); wrap.appendChild(grid);
      head.querySelector('.prev').onclick=()=>{ jm--; if(jm<1){ jm=12; jy--; } viewDate=`${jy}-${String(jm).padStart(2,'0')}-01`; render(); };
      head.querySelector('.next').onclick=()=>{ jm++; if(jm>12){ jm=1; jy++; } viewDate=`${jy}-${String(jm).padStart(2,'0')}-01`; render(); };
    }
    function close(){ wrap.remove(); document.removeEventListener('click', onDoc); }
    function onDoc(e){ if(!wrap.contains(e.target) && e.target!==input) close(); }
    setTimeout(()=>document.addEventListener('click', onDoc), 0);
    render();
  }

  function enhance(){
    document.querySelectorAll('input.jdate').forEach(inp=>{
      inp.setAttribute('placeholder','مثلاً 1403-07-25');
      inp.addEventListener('focus', ()=> createPicker(inp));
    });
  }
  window.addEventListener('DOMContentLoaded', enhance);
})();
