// js/management.js — Users & Roles (LocalStorage)
(function(){
  const STORAGE = localStorage;
  const MODS = ['مشتریان','نوبت‌ها','فروش','گزارش مالی','گزارش خدمات','فروش اقساطی','پرونده‌ها','تنظیمات'];
  const DEFAULT_ROLES = {
    'Admin':   {'*':['read','create','edit','delete','report','config']},
    'Doctor':  {'*':['read','report'], 'مشتریان':['read','edit'], 'پرونده‌ها':['read','create','edit','report']},
    'Reception': {'*':['read','create'], 'نوبت‌ها':['read','create','edit'], 'فروش':['read','create'], 'مشتریان':['read','create','edit']}
  };

  function get(k, d=null){ try{ const v=JSON.parse(STORAGE.getItem(k)||'null'); return v===null?d:v; }catch{ return d } }
  function set(k,v){ try{ STORAGE.setItem(k, JSON.stringify(v)); }catch{} }

  function ensureSeed(){
    if (!get('roles')) set('roles', DEFAULT_ROLES);
    if (!get('users')) set('users', [
      {id:1, name:'مدیر سیستم', mobile:'09372458193', role:'Admin', pin:'1234', enabled:true},
    ]);
    if (!get('prefs')) set('prefs', {pinLogin:'off', pinLength:4});
  }

  // Tabs
  function initTabs(){
    document.querySelectorAll('.tab').forEach(t=> t.addEventListener('click', ()=>{
      document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
      t.classList.add('active');
      document.querySelectorAll('.section').forEach(s=> s.classList.remove('show'));
      document.getElementById('sec-'+t.dataset.sec).classList.add('show');
    }));
  }

  // USERS
  function listUsers(){ return Array.isArray(get('users',[]))?get('users',[]):[]; }
  function saveUsers(arr){ set('users', arr); }

  function renderUsers(){
    const q = (document.getElementById('u-q')||{value:''}).value.trim().toLowerCase();
    const tb = document.querySelector('#u-table tbody'); tb.innerHTML='';
    listUsers().forEach(u=>{
      const txt = (u.name||'')+' '+(u.mobile||'')+' '+(u.role||'');
      if(q && !txt.toLowerCase().includes(q)) return;
      const st = u.enabled? 'فعال' : 'غیرفعال';
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${u.name||''}</td><td>${u.role||''}</td><td>${u.mobile||''}</td><td>${st}</td>
      <td>
        <button class="edit" data-id="${u.id}"><i class="fa-solid fa-pen-to-square"></i></button>
        <button class="toggle" data-id="${u.id}"><i class="fa-solid fa-power-off"></i></button>
        <button class="pin" data-id="${u.id}"><i class="fa-solid fa-key"></i></button>
        <button class="del" data-id="${u.id}"><i class="fa-solid fa-trash"></i></button>
      </td>`;
      tb.appendChild(tr);
    });
  }

  function nextId(){ return Date.now(); }

  function openUserDialog(user){
    const dlg = document.createElement('div');
    dlg.className='modal show';
    dlg.innerHTML = `<div class="box" style="max-width:560px">
      <h3>${user?'ویرایش کاربر':'کاربر جدید'}</h3>
      <form id="u-form" class="form-grid">
        <label>نام و نام‌خانوادگی<input type="text" id="f-name" value="${user?.name||''}" required></label>
        <label>نقش
          <select id="f-role">${Object.keys(get('roles',{})).map(r=>`<option ${user?.role===r?'selected':''}>${r}</option>`).join('')}</select>
        </label>
        <label>موبایل<input type="tel" id="f-mobile" value="${user?.mobile||''}" placeholder="09xxxxxxxxx" pattern="09\\d{9}"></label>
        <label>PIN (اختیاری برای ورود سریع)<input type="password" id="f-pin" value="${user?.pin||''}" minlength="4" maxlength="8" placeholder="مثلاً 1234"></label>
        <label>وضعیت
          <select id="f-enabled">
            <option value="true" ${user?.enabled!==false?'selected':''}>فعال</option>
            <option value="false" ${user?.enabled===false?'selected':''}>غیرفعال</option>
          </select>
        </label>
        <div style="grid-column:1/-1;display:flex;gap:.5rem">
          <button class="btn-primary" type="submit">${user?'ذخیره تغییرات':'افزودن'}</button>
          <button class="btn-secondary" type="button" id="u-cancel">انصراف</button>
        </div>
      </form>
    </div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#u-cancel').onclick = ()=> dlg.remove();
    dlg.addEventListener('click', (e)=>{ if(e.target===dlg) dlg.remove(); });
    dlg.querySelector('#u-form').addEventListener('submit', (e)=>{
      e.preventDefault();
      const obj = user? {...user}: {id:nextId()};
      obj.name = document.getElementById('f-name').value.trim();
      obj.role = document.getElementById('f-role').value;
      obj.mobile = document.getElementById('f-mobile').value.trim();
      obj.pin = document.getElementById('f-pin').value.trim();
      obj.enabled = document.getElementById('f-enabled').value==='true';
      const arr = listUsers();
      if (user){
        const i=arr.findIndex(x=>x.id===user.id); if(i>-1) arr[i]=obj;
      } else {
        arr.push(obj);
      }
      saveUsers(arr); dlg.remove(); renderUsers();
    });
  }

  document.getElementById('u-add')?.addEventListener('click', ()=> openUserDialog(null));
  document.getElementById('u-q')?.addEventListener('input', renderUsers);
  document.querySelector('#u-table tbody')?.addEventListener('click', (e)=>{
    const b = e.target.closest('button'); if(!b) return;
    const id = Number(b.dataset.id); const arr = listUsers();
    const u = arr.find(x=>x.id===id);
    if (b.classList.contains('edit')){ openUserDialog(u); }
    else if (b.classList.contains('del')){ if(confirm('حذف کاربر؟')){ saveUsers(arr.filter(x=>x.id!==id)); renderUsers(); } }
    else if (b.classList.contains('toggle')){ u.enabled=!u.enabled; saveUsers(arr); renderUsers(); }
    else if (b.classList.contains('pin')){ const p=prompt('PIN جدید (۴ تا ۸ رقم):', u.pin||''); if(p!==null){ u.pin=(p||'').slice(0,8); saveUsers(arr); renderUsers(); } }
  });

  // ROLES & PERMISSIONS
  function listRoles(){ return get('roles', DEFAULT_ROLES); }
  function saveRoles(r){ set('roles', r); }

  const ACTIONS = ['read','create','edit','delete','report','config'];
  const ACTION_LABEL = {read:'خواندن',create:'ایجاد',edit:'ویرایش',delete:'حذف',report:'گزارش',config:'تنظیمات'};

  function renderRoles(){
    const roles = listRoles();
    const tbody = document.querySelector('#r-table tbody'); tbody.innerHTML='';
    MODS.forEach(mod=>{
      const tr=document.createElement('tr');
      tr.innerHTML = `<td>${mod}</td>` + ACTIONS.map(a=>{
        // a checkbox per action per role-group? For simplicity, manage for three roles collectively
        const has = Object.values(roles).some(map => (map['*']||[]).includes(a) || (map[mod]||[]).includes(a));
        return `<td><label style="display:flex;gap:.3rem;align-items:center"><input type="checkbox" data-mod="${mod}" data-action="${a}" ${has?'checked':''}><span>${ACTION_LABEL[a]}</span></label></td>`;
      }).join('');
      tbody.appendChild(tr);
    });
  }

  function collectRoleMatrix(){
    // For simplicity, apply matrix to all roles uniformly (can expand later for per-role control UI)
    const roles = listRoles();
    const boxes = Array.from(document.querySelectorAll('#r-table tbody input[type=checkbox]'));
    const byMod = {};
    boxes.forEach(b=>{
      const m=b.dataset.mod, a=b.dataset.action;
      (byMod[m]=byMod[m]||{})[a]=b.checked;
    });
    // rewrite each role's permissions: start from empty and apply checked actions to '*' and module
    Object.keys(roles).forEach(role=>{
      const map = {};
      Object.keys(byMod).forEach(mod=>{
        const acts = Object.keys(byMod[mod]).filter(a=>byMod[mod][a]);
        if (acts.length){
          // apply module-specific grants
          map[mod] = acts.slice();
        }
      });
      roles[role] = map;
    });
    return roles;
  }

  document.getElementById('r-save')?.addEventListener('click', ()=>{
    const matrix = collectRoleMatrix();
    saveRoles(matrix);
    alert('ذخیره شد.');
  });
  document.getElementById('r-reset')?.addEventListener('click', ()=>{
    saveRoles(DEFAULT_ROLES);
    renderRoles();
  });

  // PREFS
  function loadPrefs(){
    const p = get('prefs', {pinLogin:'off', pinLength:4});
    (document.getElementById('pref-pin-login')||{}).value = p.pinLogin||'off';
    (document.getElementById('pref-pin-length')||{}).value = p.pinLength||4;
  }
  document.getElementById('prefs-form')?.addEventListener('submit', (e)=>{
    e.preventDefault();
    const pinLogin = (document.getElementById('pref-pin-login')||{}).value||'off';
    const pinLength = Number((document.getElementById('pref-pin-length')||{}).value||4);
    set('prefs', {pinLogin, pinLength});
    alert('تنظیمات ذخیره شد.');
  });

  // INIT
  ensureSeed();
  initTabs();
  renderUsers();
  renderRoles();
  loadPrefs();
})();