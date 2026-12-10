/* الخريطة العامة: القطع ملونة حسب التخمين، والمباني، والبحث */
pages.map=async()=>{$v.innerHTML=`<h1>الخريطة</h1><form class="search" id="ms"><input id="mq" placeholder="حوض/قطعة (مثال 24277/9) أو رقم مبنى أو اسم مالك"><button class="btn">بحث</button></form><div id="gm" style="height:70vh;border-radius:6px"></div><div id="mr"></div>`;
  const[parcels,blds,apps]=await Promise.all([DB.all('parcels'),DB.all('buildings'),DB.all('appraisals')]),m=L.map('gm',{preferCanvas:true});
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',maxZoom:20}).addTo(m);
  const val={};apps.filter(a=>a.active&&a.scope==='parcel').forEach(a=>val[a.Building_ID.slice(2)]=a.Appraisal_Value);
  const col=v=>!v?'#BBB':v>2000?'#7A3D0C':v>500?'#B5651D':'#E0A96D';
  const pl=L.geoJSON({type:'FeatureCollection',features:parcels.map(p=>({type:'Feature',geometry:p.geometry,properties:p}))},{style:f=>({color:'#2F5D3A',weight:.6,fillColor:col(val[f.properties.Parcel_ID]),fillOpacity:.45}),
    onEachFeature:(f,l)=>l.bindPopup(()=>`<b>حوض ${esc(f.properties.Basin_Number)} / قطعة ${esc(f.properties.Parcel_Number)}</b><br>المساحة ${fmt(f.properties.area)} م²<br>تخمين الأرض ${ils(val[f.properties.Parcel_ID])}`)}).addTo(m);
  const bl=L.geoJSON({type:'FeatureCollection',features:blds.filter(b=>b.geometry).map(b=>({type:'Feature',geometry:b.geometry,properties:b}))},{style:{color:'#1F2A24',weight:1,fillColor:'#5E8C3A',fillOpacity:.7},
    onEachFeature:(f,l)=>l.on('click',async e=>{L.DomEvent.stop(e);l.bindPopup(await bPopup(f.properties.Building_ID)).openPopup();})}).addTo(m);
  L.control.layers(null,{'القطع':pl,'المباني':bl}).addTo(m);parcels.length?m.fitBounds(pl.getBounds()):m.setView([32.085,35.18],14);
  ms.onsubmit=async e=>{e.preventDefault();const q=mq.value.trim(),bp=q.match(/^(\d+)\/(\d+)$/);let hit=[];
    if(bp)hit=parcels.filter(p=>p.Basin_Number===bp[1]&&p.Parcel_Number===bp[2]).map(p=>p.geometry);
    else if(/^\d+$/.test(q))hit=blds.filter(b=>b.Building_Number===q&&b.geometry).map(b=>b.geometry);
    else{const o=await Owners.search(q);mr.innerHTML=o.slice(0,20).map(x=>`<a class="btn" style="margin:4px" href="#owner/${esc(x.Owner_ID)}">${esc(x.Owner_Name)}</a>`).join('')||'<p>لا نتائج.</p>';return;}
    mr.innerHTML=hit.length?'':'<p>لا نتائج.</p>';if(hit.length)m.fitBounds(L.geoJSON({type:'GeometryCollection',geometries:hit}).getBounds(),{maxZoom:19});};};
async function bPopup(bid){const b=await DB.get('buildings',bid),p=await DB.get('parcels',b.Parcel_ID),fl=await DB.byIndex('floors','Building_ID',bid),un=await DB.byIndex('units','Building_ID',bid);
  const t=Tax.totals((await DB.byIndex('appraisals','Building_ID',bid)).filter(a=>a.active));
  return`<b>مبنى ${esc(b.Building_Number)}</b><br>حوض ${esc(p?.Basin_Number)} / قطعة ${esc(p?.Parcel_Number)}<br>الطوابق ${fl.length} · الشقق ${un.length} · المساحة ${fmt(b.Building_Area)} م²<br>
  التخمين ${ils(t.value)}<br>أملاك ${ils(t.p)} · معارف ${ils(t.e)}<br><b>الإجمالي ${ils(t.t)}</b>${un.length?'<br>'+un.slice(0,15).map(u=>`<a href="#unit/${esc(u.Unit_ID)}">شقة ${esc(u.Unit_Number)}</a>`).join(' · '):''}
  ${(await DB.all('buildings')).some(x=>x.needs_link&&x.Parcel_ID===b.Parcel_ID)?'<br><span class="tag warn">شقق من السجل على هذه القطعة لم تُربط بمبنى بعد</span>':''}`;}
