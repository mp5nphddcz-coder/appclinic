
/*! sync.js — Local-first data with PouchDB + optional remote replication */
(function(){
  // Wait for PouchDB
  function ready(fn){ if (window.PouchDB) fn(); else setTimeout(()=>ready(fn), 50); }
  ready(function(){
    const db = new PouchDB('clinic_app');
    const KEYS = [
      'customers','appointments','sales','installments','payments',
      'serviceLogs','inventoryItems','accountingEntries','accounts',
      'customerCodeSeq'
    ];

    // Seed localStorage from PouchDB at boot
    (async function seedFromDB(){
      for (const k of KEYS){
        try{
          const doc = await db.get(k).catch(()=>null);
          if (doc && doc.data!==undefined){
            const val = (typeof doc.data==='string') ? doc.data : JSON.stringify(doc.data);
            localStorage.setItem(k, val);
          }
        }catch(e){ /* ignore */ }
      }
      // emit an event for app to re-render if needed
      window.dispatchEvent(new Event('storage'));
    })();

    // Patch localStorage.setItem to mirror into PouchDB (best-effort)
    const _set = localStorage.setItem.bind(localStorage);
    localStorage.setItem = function(k, v){
      _set(k, v);
      if (!KEYS.includes(k)) return;
      // store JSON parse if applicable
      let data = v;
      try{ data = JSON.parse(v); }catch(e){ /* keep string */ }
      db.get(k).then(doc=>{
        doc.data = data; doc._updatedAt = new Date().toISOString();
        return db.put(doc);
      }).catch(err=>{
        if (err.status===404){
          return db.put({_id:k, data, _updatedAt: new Date().toISOString()});
        }
      }).catch(()=>{});
    };

    // When PouchDB doc changes (from remote), update localStorage too
    db.changes({since:'now', live:true, include_docs:true}).on('change', ch=>{
      const doc = ch.doc; if (!doc || !doc._id) return;
      const k = doc._id;
      if (!KEYS.includes(k)) return;
      let val = (typeof doc.data==='string') ? doc.data : JSON.stringify(doc.data||[]);
      const current = localStorage.getItem(k);
      if (current !== val){
        _set(k, val);
        window.dispatchEvent(new Event('storage'));
      }
    });

    // Remote replication if configured
    const cfg = (window.SYNC_CONFIG||{});
    if (cfg.remote){
      const remote = new PouchDB(cfg.remote, {skip_setup:false});
      db.sync(remote, {live: !!cfg.live, retry: !!cfg.retry})
        .on('error', console.error);
      // Ensure DB exists and has per-key docs initialized to arrays if missing
      (async function initDocs(){
        for (const k of KEYS){
          try{
            await remote.get(k);
          }catch(e){
            if (e && e.status===404){
              try{ await remote.put({_id:k, data: (k==='customerCodeSeq' ? '1' : [])}); }catch(_){}
            }
          }
        }
      })();
    }

    // Public API for manual sync or debug
    window.SYNC = {
      db,
      pushKey: async function(k){
        if (!KEYS.includes(k)) return;
        let v = localStorage.getItem(k);
        let data = v;
        try{ data = JSON.parse(v); }catch(e){}
        try{
          const d = await db.get(k).catch(()=>({_id:k}));
          d.data = data; d._updatedAt = new Date().toISOString();
          await db.put(d);
        }catch(e){}
      },
      pullKey: async function(k){
        if (!KEYS.includes(k)) return;
        try{
          const d = await db.get(k);
          const val = (typeof d.data==='string') ? d.data : JSON.stringify(d.data);
          localStorage.setItem(k, val);
        }catch(e){}
      }
    };
  });
})();
