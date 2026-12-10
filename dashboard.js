/* لوحة الدائرة المالية: مؤشرات وتحليلات من البيانات المحلية */
pages.dashboard=async()=>{
  const[B,P,U,O,OW,A]=await Promise.all(['buildings','parcels','units','owners','ownerships','appraisals'].map(s=>DB.all(s)));
  if(!P.length){$v.innerHTML=`<h1>لوحة الدائرة المالية</h1><div class="empty"><b>لا توجد بيانات على هذا الجهاز بعد.</b><p>حمّلي طبقات البلدية ثم افتحي سجل التخمين المشفّر أو ارفعي ملف Excel.</p><a class="btn" href="#import">استيراد البيانات</a></div>`;return;}
  const bm=Object.fromEntries(B.map(b=>[b.Building_ID,b])),pm=Object.fromEntries(P.map(p=>[p.Parcel_ID,p]));
  const act=A.filter(a=>a.active&&a.status==='approved'),eff=Tax.effective(act),T=Tax.totals(act);
  const pid=a=>a.Building_ID.startsWith('P:')?a.Building_ID.slice(2):bm[a.Building_ID]?.Parcel_ID;
  const basin={},years={},byT={};
  eff.forEach(a=>{const c=Tax.calc(a),bn=pm[pid(a)]?.Basin_Number||'غير معروف';(basin[bn]??={v:0,p:0,e:0,t:0,n:0});basin[bn].v+=+a.Appraisal_Value;basin[bn].p+=c.Property_Tax_17;basin[bn].e+=c.Education_Tax_7;basin[bn].t+=c.Total_Tax;basin[bn].n++;
    const y=a.appraised_at.slice(0,4);years[y]=(years[y]||0)+1;byT[a.Unit_ID||pid(a)]=c.Total_Tax;});
  const om=Object.fromEntries(O.map(o=>[o.Owner_ID,o])),ot={};OW.filter(x=>x.active!==false).forEach(x=>{if(byT[x.target_id])ot[x.Owner_ID]=(ot[x.Owner_ID]||0)+byT[x.target_id]*(+x.share||0);});
  const top=Object.entries(ot).sort((a,b)=>b[1]-a[1]).slice(0,10),bs=Object.entries(basin).sort((a,b)=>b[1].t-a[1].t),mx=bs[0]?.[1].t||1;
  const old=eff.filter(a=>a.appraised_at<'2016').length,noLink=B.filter(b=>b.needs_link).length,noId=O.filter(o=>Owners.status(o)!=='مؤكد').length;
  const taxedParcels=new Set(eff.map(pid)),bare=P.length-taxedParcels.size,ys=Object.entries(years).sort();
  const k=(l,v,m)=>`<div class="kpi${m?' money':''}"><span>${l}</span><b>${v}</b></div>`;
  $v.innerHTML=`<h1>لوحة الدائرة المالية</h1><p class="sub">التخمينات المعتمدة فقط، وكل عقار يُحسب مرة واحدة.</p>
  <div class="kpis">${k('المباني',fmt(B.filter(b=>b.source==='GIS').length))}${k('القطع',fmt(P.length))}${k('الشقق والوحدات',fmt(U.length))}${k('المكلفون',fmt(O.length))}
  ${k('إجمالي التخمينات',ils(T.value),1)}${k('ضريبة الأملاك 17%',ils(T.p),1)}${k('ضريبة المعارف 7%',ils(T.e),1)}${k('مجموع الضريبتين',ils(T.t),1)}</div>
  <div class="panel insight"><h2>ما يحتاج انتباه الدائرة</h2><ul>
    ${old?`<li><b>${fmt(old)}</b> عقاراً آخر تخمين له قبل 2016 (${fmt(old/eff.length*100)}% من المخمّن). مرشحة لإعادة التخمين.</li>`:''}
    <li><b>${fmt(bare)}</b> قطعة على الخريطة بلا أي تخمين مسجل (${fmt(bare/P.length*100)}%). قد تكون إيرادات غير محصّلة.</li>
    ${noLink?`<li><b>${fmt(noLink)}</b> مجموعة شقق من السجل على قطع فيها أكثر من مبنى، ولم تُربط بمبنى محدد بعد.</li>`:''}
    <li><b>${fmt(noId)}</b> مكلفاً بلا رقم هوية مؤكد، فلا يمكن التحقق من هويتهم إلا برقم المكلف.</li></ul></div>
  <div class="grid2"><div class="panel"><h2>الضرائب حسب الحوض</h2>${bs.slice(0,15).map(([b,x])=>`<div class="hbar"><span>حوض ${esc(b)}</span><i style="width:${x.t/mx*100}%"></i><b>${ils(Math.round(x.t))}</b></div>`).join('')}</div>
  <div class="panel"><h2>أعلى 10 مكلفين ضريبةً (حسب الحصة)</h2><table>${top.map(([id,t],i)=>`<tr><td>${i+1}</td><td><a href="#owner/${esc(id)}">${esc(om[id]?.Owner_Name)}</a></td><td>${ils(t)}</td></tr>`).join('')}</table></div></div><br>
  <div class="panel"><h2>الضرائب حسب الحوض</h2><div class="wrap"><table><tr><th>الحوض</th><th>عدد العقارات</th><th>قيمة التخمين</th><th>ضريبة الأملاك 17%</th><th>ضريبة المعارف 7%</th><th>مجموع الضريبتين</th></tr>
  ${bs.map(([b,x])=>`<tr><td>${esc(b)}</td><td>${fmt(x.n)}</td><td>${ils(x.v)}</td><td>${ils(x.p)}</td><td>${ils(x.e)}</td><td><b>${ils(x.t)}</b></td></tr>`).join('')}
  <tr class="tt"><td>المجموع</td><td>${fmt(eff.length)}</td><td>${ils(T.value)}</td><td>${ils(T.p)}</td><td>${ils(T.e)}</td><td>${ils(T.t)}</td></tr></table></div></div><br>
  <div class="panel"><h2>سنة آخر تخمين</h2><div class="cols">${ys.map(([y,n])=>`<div title="${n}"><i style="height:${n/Math.max(...ys.map(z=>z[1]))*120}px"></i><span>${y}</span></div>`).join('')}</div></div>`;};
