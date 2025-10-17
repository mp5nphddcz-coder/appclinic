
// ir-dates.js - Jalali/Gregorian conversion + helpers (no dependency)
(function(global){
  function div(a,b){ return ~~(a/b); }
  function mod(a,b){ return a - ~~(a/b)*b; }

  function toJalali(gy,gm,gd){
    var g_d_m=[0,31,59,90,120,151,181,212,243,273,304,334];
    var jy= (gy<=1600)? 0: 979;
    gy-=(gy<=1600)? 621: 1600;
    var gy2 = (gm>2)? (gy+1): gy;
    var days = (365*gy) + div(gy2+3,4) - div(gy2+99,100) + div(gy2+399,400) - 80 + gd + g_d_m[gm-1];
    jy+= 33*div(days,12053); days%=12053;
    jy+= 4*div(days,1461); days%=1461;
    if(days>365){ jy+=div(days-1,365); days=(days-1)%365; }
    var jm = (days<186)? 1+div(days,31) : 7 + div(days-186,30);
    var jd = 1 + ((days<186)? mod(days,31) : mod(days-186,30));
    return {jy:jy+1, jm:jm, jd:jd};
  }

  function toGregorian(jy,jm,jd){
    jy-=979; var days = 365*jy + div(jy,33)*8 + div(mod(jy,33)+3,4) + jd + ((jm<7)? (jm-1)*31 : ((jm-7)*30+186)) - 1;
    var gy = 1600 + 400*div(days,146097); days%=146097;
    var leap=true;
    if(days>=36525){ days--; gy+=100*div(days,36524); days%=36524; if(days>=365) days++; else leap=false; }
    gy+= 4*div(days,1461); days%=1461;
    if(days>=366){ leap=false; days--; gy+=div(days,365); days%=365; }
    var gd = days+1;
    var sal_a = [0,31,(leap?29:28),31,30,31,30,31,31,30,31,30,31];
    var gm=0;
    for(gm=0; gm<13; gm++){ var v=sal_a[gm]; if(gd>v) gd-=v; else break; }
    return {gy:gy, gm:gm, gd:gd};
  }

  function pad(n){ return (n<10?'0':'')+n; }
  function formatJalaliFromGregorianStr(gstr){
    if(!gstr) return '';
    var s=String(gstr).replace(/\//g,'-').slice(0,10);
    var p=s.split('-'); if(p.length<3) return s;
    var jy=toJalali(+p[0],+p[1],+p[2]);
    return jy.jy+'-'+pad(jy.jm)+'-'+pad(jy.jd);
    }
  function jalaliToGregorianISO(jstr){
    if(!jstr) return '';
    var p=String(jstr).split('-'); if(p.length<3) return '';
    var g=toGregorian(+p[0],+p[1],+p[2]);
    return g.gy+'-'+pad(g.gm)+'-'+pad(g.gd);
  }
  function parseJalali(jstr){
    var iso = jalaliToGregorianISO(jstr); if(!iso) return null;
    var t = Date.parse(iso); return isNaN(t)? null : new Date(t);
  }
  function todayJalali(){
    var now=new Date(); return formatJalaliFromGregorianStr(now.toISOString());
  }
  function monthRangeJalaliOf(date){
    var s = formatJalaliFromGregorianStr(date.toISOString());
    var p = s.split('-'); var jy=+p[0], jm=+p[1];
    return {from: jy+'-'+pad(jm)+'-01', to: jy+'-'+pad(jm)+'-31'};
  }

  global.IRDates = {toJalali,toGregorian,formatJalaliFromGregorianStr,jalaliToGregorianISO,parseJalali,todayJalali,monthRangeJalaliOf};
})(window);
