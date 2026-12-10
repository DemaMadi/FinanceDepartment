/* خريطة الدائرة المالية: الحوض ← الحي ← القطعة ← المبنى ← الشقة، مع تلوين حسب حالة التخمين */
const OFF={dx:0,dy:0};// معايرة بالمتر من الإعدادات
const ll=c=>L.latLng(c[1]+OFF.dy/111320,c[0]+OFF.dx/94300);
const ESRI=()=>L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19,attribution:'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'});
const STATUS={new:['#43A047','تخمين 2020 فأحدث'],mid:['#FDD835','تخمين 2016–2019'],old:['#FB8C00','تخمين قبل 2016'],none:['#E53935','بلا تخمين']};
pages.map=async()=>{
  for(const k of['map_dx','map_dy']){const s=await DB.get('settings',k);OFF[k.slice(4)]=s?+s.value:0;}
  const[P,B,Q,Bs,A]=await Promise.all(['parcels','buildings','quarters','basins','appraisals'].map(s=>DB.all(s)));
  if(!P.length){$v.innerHTML='<h1>الخريطة</h1><div class="empty">حمّلي طبقات البلدية من «استيراد البيانات» أولاً.<br><br><a class="btn" href="#import">استيراد البيانات</a></div>';return;}
  const bm=Object.fromEntries(B.map(b=>[b.Building_ID,b])),bn=Object.fromEntries(Bs.map(b=>[b.Basin_Number,b.name]));
  const info={};Tax.effective(A.filter(a=>a.active&&a.status==='approved')).forEach(a=>{const pid=a.Building_ID.startsWith('P:')?a.Building_ID.slice(2):bm[a.Building_ID]?.Parcel_ID;if(!pid)return;
    const x=info[pid]??={v:0,p:0,e:0,t:0,y:''},c=Tax.calc(a);x.v+=+a.Appraisal_Value;x.p+=c.Property_Tax_17;x.e+=c.Education_Tax_7;x.t+=c.Total_Tax;if(a.appraised_at>x.y)x.y=a.appraised_at;});
  const st=id=>{const x=info[id];return!x?'none':x.y>='2020'?'new':x.y>='2016'?'mid':'old';};
  $v.innerHTML=`<div class="gis"><div class="gtool">
    <select id="sb"><option value="">كل الأحواض</option>${[...new Set(P.map(p=>p.Basin_Number))].sort((a,b)=>a-b).map(b=>`<option value="${esc(b)}">${esc(b)} – ${esc(bn[b]||'')}</option>`).join('')}</select>
    <select id="sq"><option value="">كل الأحياء</option></select>
    <form id="ms" class="gsearch"><input id="mq" placeholder="حوض/قطعة مثل 24277/9، أو رقم مبنى، أو اسم مالك"><button class="btn">بحث</button></form></div>
    <div class="gbody"><div id="gm"></div><aside id="gp" class="gpanel"><h2>تفاصيل</h2><p class="sub">اختاري قطعة أو مبنى على الخريطة.</p>
    <div class="legend">${Object.values(STATUS).map(([c,l])=>`<div><i style="background:${c}"></i>${l}</div>`).join('')}<div><i style="background:none;border:2px solid #fff"></i>حدود الحوض</div></div></aside></div></div>`;
  const m=L.map('gm',{preferCanvas:true,zoomControl:true});ESRI().addTo(m);
  const gj=(fs,o)=>L.geoJSON({type:'FeatureCollection',features:fs},{coordsToLatLng:ll,...o});
  const basins=gj(Bs.filter(b=>b.geometry).map(b=>({type:'Feature',geometry:b.geometry,properties:b})),{interactive:false,style:{color:'#fff',weight:2.5,fill:false}}).addTo(m);
  const quarters=gj(Q.map(q=>({type:'Feature',geometry:q.geometry,properties:q})),{interactive:false,style:{color:'#90CAF9',weight:1.5,dashArray:'5 4',fill:false}}).addTo(m);
  let sel;const hl=l=>{sel&&sel.setStyle({weight:sel.feature.properties.Building_ID?1:.7,color:sel._c});sel=l;l._c=l.options.color;l.setStyle({weight:4,color:'#00E5FF'});l.bringToFront();};
  const parcels=gj(P.map(p=>({type:'Feature',geometry:p.geometry,properties:p})),{style:f=>{const c=STATUS[st(f.properties.Parcel_ID)][0];return{color:c,weight:.7,fillColor:c,fillOpacity:.28};},
    onEachFeature:(f,l)=>l.on('click',e=>{L.DomEvent.stop(e);hl(l);parcelPanel(f.properties,info[f.properties.Parcel_ID],bn);})}).addTo(m);
  const blds=gj(B.filter(b=>b.geometry).map(b=>({type:'Feature',geometry:b.geometry,properties:b})),{style:{color:'#263238',weight:1,fillColor:'#ECEFF1',fillOpacity:.75},
    onEachFeature:(f,l)=>l.on('click',e=>{L.DomEvent.stop(e);hl(l);buildingPanel(f.properties.Building_ID);})});
  m.on('zoomend',()=>m.getZoom()>=17?blds.addTo(m):blds.remove());
  L.control.layers({'صور فضائية':m._layers[Object.keys(m._layers)[0]]},{'الأحواض':basins,'الأحياء':quarters,'القطع (حالة التخمين)':parcels,'المباني (من تكبير 17)':blds},{position:'topleft'}).addTo(m);
  m.fitBounds(parcels.getBounds());
  const zoomTo=fs=>{const g=gj(fs.map(p=>({type:'Feature',geometry:p.geometry,properties:{}})));if(fs.length)m.fitBounds(g.getBounds(),{maxZoom:19});};
  sb.onchange=()=>{const b=sb.value,qs=Q.filter(q=>q.Basin_Number===b);sq.innerHTML='<option value="">كل الأحياء</option>'+qs.map(q=>`<option value="${esc(q.Quarter_ID)}">حي ${esc(q.Quarter_ID.split('/')[1])} ${esc(q.name||'')}</option>`).join('');
    const fs=P.filter(p=>!b||p.Basin_Number===b);parcels.setStyle(f=>({fillOpacity:!b||f.properties.Basin_Number===b?.35:.05,opacity:!b||f.properties.Basin_Number===b?1:.2}));zoomTo(fs);basinPanel(b,fs,info,bn,st);};
  sq.onchange=()=>zoomTo(P.filter(p=>sq.value?p.Quarter_ID===sq.value:p.Basin_Number===sb.value));
  ms.onsubmit=async e=>{e.preventDefault();const q=mq.value.trim(),bp=q.match(/^(\d+)\s*\/\s*(\d+)$/);
    if(bp){const fs=P.filter(p=>p.Basin_Number===bp[1]&&p.Parcel_Number===bp[2]);if(!fs.length)return gp.innerHTML=`<p>لا توجد قطعة ${esc(q)} على الخريطة.</p>`;zoomTo(fs);
      parcels.eachLayer(l=>{if(l.feature.properties===fs[0]){hl(l);parcelPanel(fs[0],info[fs[0].Parcel_ID],bn);}});return;}
    if(/^\d+$/.test(q)){const b=B.filter(x=>x.Building_Number===q&&x.geometry);zoomTo(b);if(b[0])buildingPanel(b[0].Building_ID);else gp.innerHTML='<p>لا يوجد مبنى بهذا الرقم.</p>';return;}
    const o=await Owners.search(q);gp.innerHTML=`<h2>نتائج «${esc(q)}»</h2>`+(o.slice(0,30).map(x=>`<p><a href="#owner/${esc(x.Owner_ID)}">${esc(x.Owner_Name)}</a> <span class="tag">${esc(x.Owner_ID)}</span></p>`).join('')||'<p>لا نتائج.</p>');};};
const row=(l,v)=>`<tr><th>${l}</th><td>${v}</td></tr>`;
const taxRows=(v,p,e,t)=>`<tr class="tv"><th>قيمة التخمين</th><td>${ils(v)}</td></tr><tr><th>ضريبة الأملاك 17%</th><td>${ils(p)}</td></tr><tr><th>ضريبة المعارف 7%</th><td>${ils(e)}</td></tr><tr class="tt"><th>مجموع الضريبتين</th><td>${ils(t)}</td></tr>`;
function basinPanel(b,fs,info,bn,st){if(!b)return;const c={new:0,mid:0,old:0,none:0};let t=0,v=0,pp=0,ee=0;fs.forEach(p=>{const x=info[p.Parcel_ID];c[st(p.Parcel_ID)]++;t+=x?.t||0;v+=x?.v||0;pp+=x?.p||0;ee+=x?.e||0;});
  gp.innerHTML=`<h2>حوض ${esc(b)} – ${esc(bn[b]||'')}</h2><table>${row('عدد القطع',fmt(fs.length))}${taxRows(v,pp,ee,t)}${Object.entries(STATUS).map(([k,[col,l]])=>row(`<i class="dot" style="background:${col}"></i>${l}`,fmt(c[k])+' قطعة')).join('')}</table>`;}
async function parcelPanel(p,x,bn){const bl=await DB.byIndex('buildings','Parcel_ID',p.Parcel_ID),own=await DB.byIndex('ownerships','target_id',p.Parcel_ID),q=await DB.get('quarters',p.Quarter_ID);
  let units=0;for(const b of bl)units+=(await DB.byIndex('units','Building_ID',b.Building_ID)).length;const names=await Promise.all(own.map(o=>DB.get('owners',o.Owner_ID)));
  gp.innerHTML=`<h2>قطعة ${esc(p.Parcel_Number)} / حوض ${esc(p.Basin_Number)}</h2><table>${row('الحوض',esc(p.Basin_Number)+' – '+esc(bn[p.Basin_Number]||''))}${row('الحي',esc(p.quarter)+(q?.name?' – '+esc(q.name):''))}
  ${row('المساحة',fmt(p.area)+' م²')}${row('المباني',fmt(bl.filter(b=>b.source==='GIS').length))}${row('الشقق والوحدات',fmt(units))}${row('آخر تخمين',x?x.y.slice(0,4):'لا يوجد')}${taxRows(x?.v,x?.p,x?.e,x?.t)}</table>
  ${p.dup?'<p class="tag warn">رقم قطعة مكرر في طبقة القطع – يحتاج مراجعة</p>':''}${bl.some(b=>b.needs_link)?'<p class="tag warn">شقق من السجل لم تُربط بمبنى محدد</p>':''}
  <h3>مالكو الأرض</h3>${own.map((o,i)=>`<p><a href="#owner/${esc(o.Owner_ID)}">${esc(names[i]?.Owner_Name||o.Owner_ID)}</a> – ${fmt(o.share*100)}%</p>`).join('')||'<p class="sub">لا يوجد مالك مسجل للأرض.</p>'}
  ${bl.filter(b=>b.source==='GIS').map(b=>`<button class="btn sm" onclick="buildingPanel('${esc(b.Building_ID)}')">مبنى ${esc(b.Building_Number)}</button>`).join(' ')}`;}
async function buildingPanel(id){const b=await DB.get('buildings',id),p=await DB.get('parcels',b.Parcel_ID),fl=await DB.byIndex('floors','Building_ID',id),un=await DB.byIndex('units','Building_ID',id),ap=(await DB.byIndex('appraisals','Building_ID',id)).filter(a=>a.active);
  const T=Tax.totals(ap),byF={};un.forEach(u=>(byF[u.Floor_Number]??=[]).push(u));
  gp.innerHTML=`<h2>مبنى ${esc(b.Building_Number)}</h2><table>${row('الحوض / القطعة',`${esc(p?.Basin_Number)} / ${esc(p?.Parcel_Number)}`)}${row('مساحة البناء',fmt(b.Building_Area)+' م²')}${row('الطوابق',fmt(fl.length))}${row('الشقق والوحدات',fmt(un.length))}
  ${taxRows(T.value,T.p,T.e,T.t)}</table>
  ${Object.keys(byF).sort((a,b)=>a-b).map(f=>`<h3>الطابق ${f==='0'?'الأرضي':esc(f)}</h3>${byF[f].map(u=>`<a class="chip" href="#unit/${esc(u.Unit_ID)}">${esc(u.Unit_Number)} · ${esc(u.use||'')}</a>`).join('')}`).join('')}
  <p class="sub">Building_ID: ${esc(id)}</p>`;}
