// js/dashboard.js — dynamic today's summary
(function(){
  function get(k){ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch{ return null } }
  const list = k => Array.isArray(get(k))?get(k):[];
  const money = n => Number(n||0).toLocaleString('fa-IR');

  function isToday(iso){
    if(!iso) return false;
    const d = new Date(iso); const now = new Date();
    return d.getFullYear()===now.getFullYear() && d.getMonth()===now.getMonth() && d.getDate()===now.getDate();
  }

  function calc(){
    // income/payments
    const appts = list('appointments');
    const payments = list('payments');
    const expenses = list('expenses');

    let recv = 0; // دریافت‌های ثبت شده امروز
    appts.forEach(a=>{
      const dt = a.date||a.when||a.ts||'';
      if(isToday(dt)){
        recv += Number(a.paid ?? a.amount ?? a.price ?? 0);
      }
    });
    payments.forEach(p=>{
      if((p.type||'income')==='income' && isToday(p.date||'')){
        recv += Number(p.amount||0);
      }
    });

    let prepaid = 0;
    appts.forEach(a=>{
      const dt = a.date||a.when||a.ts||'';
      if(isToday(dt) && Number(a.prepaid||0)>0) prepaid += Number(a.prepaid||0);
    });

    let cost = 0;
    expenses.forEach(e=>{
      if(isToday(e.date||'')) cost += Number(e.amount||0);
    });

    const balance = recv + prepaid - cost;

    const ids = {
      recv: 'home-kpi-recv',
      prepaid: 'home-kpi-prepaid',
      cost: 'home-kpi-cost',
      bal: 'home-kpi-balance'
    };
    document.getElementById(ids.recv)?.replaceChildren(document.createTextNode(money(recv)));
    document.getElementById(ids.prepaid)?.replaceChildren(document.createTextNode(money(prepaid)));
    document.getElementById(ids.cost)?.replaceChildren(document.createTextNode(money(cost)));
    document.getElementById(ids.bal)?.replaceChildren(document.createTextNode(money(balance)));
  }

  window.addEventListener('DOMContentLoaded', calc);
})();