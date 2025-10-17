// Clock + demo handlers
function div(a, b){ return Math.floor(a / b); }
function jalali_from_gregorian(g_y, g_m, g_d){
  var g_days_in_month = [31,28,31,30,31,30,31,31,30,31,30,31];
  var j_days_in_month = [31,31,31,31,31,31,30,30,30,30,30,29];
  var gy = g_y-1600; var gm = g_m-1; var gd = g_d-1;
  var g_day_no = 365*gy + div(gy+3,4) - div(gy+99,100) + div(gy+399,400);
  for (var i=0; i<gm; ++i) g_day_no += g_days_in_month[i];
  if (gm>1 && ((g_y%4==0 && g_y%100!=0) || (g_y%400==0))) g_day_no++;
  g_day_no += gd;
  var j_day_no = g_day_no-79;
  var j_np = div(j_day_no, 12053);
  j_day_no %= 12053;
  var jy = 979 + 33*j_np + 4*div(j_day_no,1461);
  j_day_no %= 1461;
  if (j_day_no >= 366){ jy += div(j_day_no-1,365); j_day_no = (j_day_no-1)%365; }
  for (var j=0; j<11 && j_day_no >= j_days_in_month[j]; ++j){ j_day_no -= j_days_in_month[j]; }
  var jm = j+1; var jd = j_day_no+1; return [jy, jm, jd];
}
function toPersianDigits(str){ const m={'0':'۰','1':'۱','2':'۲','3':'۳','4':'۴','5':'۵','6':'۶','7':'۷','8':'۸','9':'۹'}; return String(str).replace(/[0-9]/g,d=>m[d]); }
function pad(n){ return n<10 ? '0'+n : ''+n; }
function updateClock(){
  const now = new Date();
  const h=pad(now.getHours()), m=pad(now.getMinutes()), s=pad(now.getSeconds());
  const t = document.getElementById('clock-time'); if (t) t.textContent = toPersianDigits(`${h}:${m}:${s}`);
  const [jy, jm, jd] = jalali_from_gregorian(now.getFullYear(), now.getMonth()+1, now.getDate());
  const months = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  const weekdays = ['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه'];
  const dateStr = `${weekdays[now.getDay()]} ${toPersianDigits(jd)} ${months[jm-1]} ${toPersianDigits(jy)}`;
  const d1 = document.getElementById('clock-date'); if (d1) d1.textContent = dateStr;
  const d2 = document.getElementById('status-date'); if (d2) d2.textContent = dateStr;
}
setInterval(updateClock,1000); updateClock();

document.querySelectorAll('.tool[data-demo="true"]').forEach(btn => {
  btn.addEventListener('click', () => {
    const canvas = document.querySelector('.canvas');
    if (canvas) canvas.innerHTML = `<div class="empty-state"><i class="fa-regular fa-square-check"></i><p>«${btn.innerText.trim()}» باز شد (نمونه نمایشی).</p></div>`;
  });
});
