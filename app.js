const $v=document.getElementById('view');
const fmt=n=>new Intl.NumberFormat('ar-PS',{maximumFractionDigits:2}).format(n||0);
const ils=n=>fmt(n)+' ₪';
const pages={
  async dashboard(){
    const[b,p,u,o,apps]=await Promise.all(['buildings','parcels','units','owners'].map(s=>DB.count(s)).concat(DB.all('appraisals')));
    const t=Tax.totals(apps),r=await Tax.rates();
    const k=(l,v,m)=>`<div class="kpi${m?' money':''}"><span>${l}</span><b>${v}</b></div>`;
    $v.innerHTML=`<h1>لوحة الدائرة المالية</h1>
    <p class="sub">نسبة ضريبة الأملاك ${r.property_tax_rate*100}% وضريبة المعارف ${r.education_tax_rate*100}% من قيمة التخمين. المجاميع تشمل التخمينات المعتمدة فقط.</p>
    ${b+p===0?`<div class="empty"><b>لا توجد بيانات بعد.</b> ابدأ برفع ملف التخمين وطبقات الأحواض والقطع والمباني.<br><br><a class="btn" href="#import">استيراد البيانات</a></div>`:''}
    <div class="kpis">${k('المباني',fmt(b))}${k('القطع/العقارات',fmt(p))}${k('الشقق والوحدات',fmt(u))}${k('المكلفون',fmt(o))}
    ${k('إجمالي التخمينات',ils(t.value),1)}${k('ضريبة الأملاك',ils(t.p),1)}${k('ضريبة المعارف',ils(t.e),1)}${k('إجمالي الضرائب',ils(t.t),1)}</div>
    <div class="grid2"><div class="panel"><h2>التخمينات والضرائب حسب الحوض</h2><p class="sub">تظهر بعد الاستيراد (المرحلة الخامسة).</p></div>
    <div class="panel"><h2>توزيع المباني حسب عدد الطوابق</h2><p class="sub">تظهر بعد إدخال الطوابق (المرحلة الثانية).</p></div></div>`;
  }
};
const esc=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const soon=n=>()=>{$v.innerHTML=`<h1>${n}</h1><p class="sub">هذه الشاشة تُبنى في المرحلة القادمة.</p>`;};
['import','buildings','appraisal','map','reports','settings'].forEach(id=>pages[id]=soon(document.querySelector(`a[href="#${id}"]`).textContent));
function route(){const[id,arg]=decodeURIComponent((location.hash||'#dashboard').slice(1)).split('/');
  document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+id||(id==='owner'&&a.hash==='#owners')));
  (pages[id]||pages.dashboard)(arg).catch(e=>$v.innerHTML=`<p>تعذر فتح قاعدة البيانات المحلية: ${e.message}</p>`);}
addEventListener('hashchange',route);route();
