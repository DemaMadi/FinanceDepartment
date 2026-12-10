/* واجهة دليل أملاك المالك */
pages.owners=async()=>{const rv=await Owners.review();
  $v.innerHTML=`<h1>دليل أملاك المالك</h1><p class="sub">ابحث بالاسم أو رقم الهوية أو رقم المالك الداخلي. تشابه الأسماء لا يدمج المالكين.</p>
  <form class="search" id="sf"><input id="q" placeholder="مثال: 401234567 أو محمد أحمد" aria-label="بحث"><button class="btn">بحث</button></form><div id="res"></div>
  <div class="panel"><h2>سجلات تحتاج مراجعة</h2><p>أسماء متطابقة بمعرّفات مختلفة: <b>${rv.sameName.length}</b> · رقم هوية مكرر لأكثر من مالك: <b>${rv.sameId.length}</b> · بلا رقم هوية صالح: <b>${rv.unverified.length}</b></p>
  ${rv.sameName.length?`<div class="wrap"><table><tr><th>الاسم</th><th>المعرّفات</th></tr>${rv.sameName.slice(0,50).map(l=>`<tr><td>${esc(l[0].Owner_Name)}</td><td>${l.map(o=>`<a href="#owner/${esc(o.Owner_ID)}">${esc(o.Owner_ID)}</a>`).join('، ')}</td></tr>`).join('')}</table></div>`:''}</div>`;
  sf.onsubmit=async e=>{e.preventDefault();const r=await Owners.search(q.value);
    res.innerHTML=r.length?`<div class="wrap"><table><tr><th>المالك</th><th>رقم الهوية</th><th>رقم المالك</th><th>التحقق</th></tr>${r.map(o=>{const s=Owners.status(o);
      return`<tr><td><a href="#owner/${esc(o.Owner_ID)}">${esc(o.Owner_Name)}</a></td><td>${esc(Owners.normId(o.national_id))}</td><td>${esc(o.Owner_ID)}</td><td><span class="tag${s==='مؤكد'?'':' warn'}">${s}</span></td></tr>`}).join('')}</table></div>`
      :`<p>لا يوجد مالك بهذا البحث. تأكد من الرقم أو جرّب جزءاً من الاسم.</p>`;};};

pages.owner=async id=>{const P=await Owners.portfolio(id);if(!P.owner){$v.innerHTML='<p>المالك غير موجود.</p>';return;}
  const o=P.owner,s=P.summary,st=Owners.status(o),k=(l,v,m)=>`<div class="kpi${m?' money':''}"><span>${l}</span><b>${v}</b></div>`;
  $v.innerHTML=`<h1>${esc(o.Owner_Name)}</h1><p class="sub">رقم الهوية ${esc(Owners.normId(o.national_id))||'—'} · رقم المالك ${esc(o.Owner_ID)} · <span class="tag${st==='مؤكد'?'':' warn'}">${st}</span></p>
  <div class="kpis">${k('العقارات',fmt(s.props))}${k('المباني',fmt(s.buildings))}${k('الشقق',fmt(s.units))}${k('الأحواض / القطع',fmt(s.basins)+' / '+fmt(s.parcels))}${k('مساحة الشقق م²',fmt(s.unitArea))}
  ${k('قيم التخمين الكاملة',ils(s.value),1)}${k('قيمة حصته',ils(s.shareValue),1)}${k('ضريبة الأملاك (حصته)',ils(s.p),1)}${k('ضريبة المعارف (حصته)',ils(s.e),1)}${k('إجمالي الضرائب (حصته)',ils(s.t),1)}</div>
  <div class="bar"><button class="btn" id="bm">عرض كل العقارات على الخريطة</button><button class="btn" id="bx">تصدير Excel</button><button class="btn" onclick="print()">طباعة الكشف</button></div>
  <div id="omap" hidden></div><div class="wrap"><table><tr><th>الحوض</th><th>القطعة</th><th>المبنى</th><th>الطابق</th><th>الشقة</th><th>المساحة</th><th>الحصة</th><th>التخمين الكامل</th><th>أملاك 17%</th><th>معارف 7%</th><th>الإجمالي</th><th>ضريبة حصته</th><th>حالة التخمين</th></tr>
  ${P.rows.map(r=>`<tr><td>${esc(r.parcel?.Basin_Number)}</td><td>${esc(r.parcel?.Parcel_Number)}</td><td>${esc(r.b?.Building_Number)}</td><td>${esc(r.floor?.Floor_Number??r.unit?.Floor_Number)}</td>
  <td>${r.unit?`<a href="#unit/${esc(r.unit.Unit_ID)}">${esc(r.unit.Unit_Number)}</a>`:'—'}</td><td>${fmt(r.unit?.area)}</td>
  <td>${fmt(r.share*100)}%${r.coOwners>1?` <span class="tag">${r.coOwners} شركاء</span>`:''}${Math.abs(r.shareSum-1)>0.001?' <span class="tag warn">الحصص ≠ 100%</span>':''}</td>
  <td>${ils(r.value)}</td><td>${ils(r.c.Property_Tax_17)}</td><td>${ils(r.c.Education_Tax_7)}</td><td>${ils(r.c.Total_Tax)}</td><td>${ils(r.shareTax)}</td>
  <td>${r.a?(r.a.status==='approved'?'معتمد':'مسودة'):'غير مخمّن'}</td></tr>`).join('')}</table></div>`;
  bx.onclick=()=>{const ws=XLSX.utils.json_to_sheet(P.rows.map(r=>({'المالك':o.Owner_Name,'رقم الهوية':Owners.normId(o.national_id),'الحوض':r.parcel?.Basin_Number,'القطعة':r.parcel?.Parcel_Number,
    'Building_ID':r.b?.Building_ID,'المبنى':r.b?.Building_Number,'الطابق':r.floor?.Floor_Number??r.unit?.Floor_Number,'الشقة':r.unit?.Unit_Number,'المساحة':r.unit?.area,'الحصة':r.share,
    'التخمين الكامل':r.value,'ضريبة الأملاك':r.c.Property_Tax_17,'ضريبة المعارف':r.c.Education_Tax_7,'إجمالي الضرائب':r.c.Total_Tax,'قيمة الحصة':r.shareValue,'ضريبة الحصة':r.shareTax,
    'حالة التخمين':r.a?r.a.status:'none','الإحداثيات':r.b?.lat?`${r.b.lat},${r.b.lng}`:''})));
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'أملاك المالك');XLSX.writeFile(wb,`كشف_أملاك_${o.Owner_ID}.xlsx`);};
  bm.onclick=()=>ownerMap(P);};

// الموقع على مستوى المبنى فقط (Building_ID)؛ الشقق تشترك في نقطة المبنى
function ownerMap(P){omap.hidden=false;if(window._om)_om.remove();const m=window._om=L.map('omap');
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:19,attribution:'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'}).addTo(m);
  const byB={};P.rows.filter(r=>r.b).forEach(r=>(byB[r.b.Building_ID]??=[]).push(r));const pts=[];
  Object.values(byB).forEach(l=>{const b=l[0].b;let lay;
    if(b.geometry){lay=L.geoJSON(b.geometry,{style:{color:'#B5651D',weight:3,fillOpacity:.5}});}else if(b.lat){lay=L.circleMarker([b.lat,b.lng],{color:'#B5651D',radius:9});}else return;
    lay.bindTooltip(`حوض ${esc(l[0].parcel?.Basin_Number)} / قطعة ${esc(l[0].parcel?.Parcel_Number)} – ${l.filter(r=>r.unit).length} شقة`,{permanent:true,direction:'top'});
    lay.bindPopup(`<b>مبنى ${esc(b.Building_Number)}</b><br>${l.map(r=>r.unit?`<a href="#unit/${esc(r.unit.Unit_ID)}">شقة ${esc(r.unit.Unit_Number)} – طابق ${esc(r.floor?.Floor_Number??r.unit.Floor_Number)}</a>`:'المبنى كاملاً').join('<br>')}`);
    lay.addTo(m);pts.push(lay.getBounds?lay.getBounds():L.latLngBounds([lay.getLatLng()]));});
  if(pts.length)m.fitBounds(pts.reduce((a,b)=>a.extend(b)));else{m.setView([32.085,35.18],14);omap.insertAdjacentHTML('afterend','<p class="sub">لا توجد مبانٍ مربوطة بالخريطة لهذا المالك بعد. يتم الربط عند استيراد طبقة المباني.</p>');}}

pages.unit=async id=>{const u=await DB.get('units',id);if(!u){$v.innerHTML='<p>الشقة غير موجودة.</p>';return;}
  const b=await DB.get('buildings',u.Building_ID),apps=await DB.byIndex('appraisals','Unit_ID',id),own=await DB.byIndex('ownerships','target_id',id);
  const names=await Promise.all(own.map(x=>DB.get('owners',x.Owner_ID)));
  $v.innerHTML=`<h1>شقة ${esc(u.Unit_Number)} – مبنى ${esc(b?.Building_Number)}</h1><p class="sub">Building_ID: ${esc(u.Building_ID)} · المساحة ${fmt(u.area)} م² · الاستخدام ${esc(u.use)}</p>
  <div class="panel"><h2>المالكون والحصص</h2><table><tr><th>المالك</th><th>الحصة</th></tr>${own.map((x,i)=>`<tr><td><a href="#owner/${esc(x.Owner_ID)}">${esc(names[i]?.Owner_Name||x.Owner_ID)}</a></td><td>${fmt(x.share*100)}%</td></tr>`).join('')}</table></div><br>
  <div class="panel"><h2>سجل التخمين</h2><table><tr><th>التاريخ</th><th>التخمين</th><th>أملاك</th><th>معارف</th><th>الإجمالي</th><th>الحالة</th></tr>${apps.map(a=>{const c=Tax.calc(a);
  return`<tr><td>${esc(a.appraised_at)}</td><td>${ils(a.Appraisal_Value)}</td><td>${ils(c.Property_Tax_17)}</td><td>${ils(c.Education_Tax_7)}</td><td>${ils(c.Total_Tax)}</td><td>${a.status==='approved'?'معتمد':'مسودة'}</td></tr>`}).join('')}</table></div>`;};
