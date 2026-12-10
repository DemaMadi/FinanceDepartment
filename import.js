/* الاستيراد: طبقات Shapefile (zip) وسجل التخمين Excel. إضافة فقط، دون استبدال أي سجل موجود. */
const center=g=>{let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;JSON.stringify(g.coordinates).replace(/-?[\d.]+,-?[\d.]+/g,m=>{const[x,y]=m.split(',').map(Number);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);});return{lat:(y0+y1)/2,lng:(x0+x1)/2};};
const Import={
  async layers(buf){return this.collections([].concat(await shp(buf)));},
  // الطبقات الجاهزة في المستودع (GeoJSON بإحداثيات WGS84) – بدون أسماء أو هواتف
  async fromSite(){const out=[];for(const n of['blocks','quarters','parcels','buildings','units']){const r=await fetch(n+'.geojson');if(!r.ok)throw Error('الملف '+n+'.geojson غير موجود في المستودع');const fc=await r.json();fc.fileName=n;out.push(fc);}return this.collections(out);},
  async collections(fc){const out={};
    for(const L of fc){const n=(L.fileName||'').toLowerCase(),F=L.features.filter(f=>f.geometry);
      if(n.includes('block'))out.basins=await DB.addNew('basins',F.map(f=>({Basin_Number:String(f.properties.b_number),name:f.properties.b_a_name,geometry:f.geometry})));
      else if(n.includes('quarter'))out.quarters=await DB.addNew('quarters',F.map(f=>{const p=f.properties,c=p.q_code.split('/');return{Quarter_ID:c[3]+'/'+c[4],Basin_Number:c[3],name:p.q_a_name||p.q_l_name,geometry:f.geometry};}));
      else if(n.includes('parcel'))out.parcels=await DB.addNew('parcels',F.map(f=>{const p=f.properties;
        return{Parcel_ID:p.Parcel_ID||p.bqpcode,Basin_Number:String(p.b_number),Parcel_Number:String(p.p_number),quarter:String(p.q_number),Quarter_ID:p.b_number+'/'+p.q_number,dup:!!p.dup,area:+p.area,geometry:f.geometry,...center(f.geometry)};}));
      else if(n.includes('unit')){const fl={},un=[];F.filter(f=>f.properties.Building_ID).forEach(f=>{const p=f.properties,b=p.Building_ID,fn=String(p.FloorNumbe??p.UoU_Floor??0),fid=b+':'+fn;
          fl[fid]??={Floor_ID:fid,Building_ID:b,Floor_Number:fn};un.push({Unit_ID:'S:'+p.UNIT_ID,Building_ID:b,Floor_ID:fid,Floor_Number:fn,Unit_Number:p.UoU_Code,use:p['تصنيف']||p.BuildingCa,source:'مسح 2022',lat:f.geometry.coordinates[1],lng:f.geometry.coordinates[0]});});
        out.floors=await DB.addNew('floors',Object.values(fl));out.units_survey=await DB.addNew('units',un);out.units_unlinked=F.length-un.length;}
      else if(n.includes('building'))out.buildings=await DB.addNew('buildings',F.map(f=>{const p=f.properties;
        return{Building_ID:p.bqpb_code,Parcel_ID:p.Parcel_ID||p.bqp_code,Building_Number:String(p.bld_number),Building_Area:+p.s_area_m2||0,source:'GIS',geometry:f.geometry,...center(f.geometry)};}));}
    await DB.put('imports',{id:DB.uid(),type:'layers',at:new Date().toISOString(),result:out});return out;},
  async register(buf,log){
    const rows=XLSX.utils.sheet_to_json(XLSX.read(buf).Sheets[XLSX.read(buf).SheetNames[0]],{defval:''});
    const parcels=await DB.all('parcels'),bld=await DB.all('buildings'),byBP={},bByP={};
    parcels.forEach(p=>(byBP[p.Basin_Number+'/'+p.Parcel_Number]??=[]).push(p));bld.forEach(b=>(bByP[b.Parcel_ID]??=[]).push(b));
    const owners={},own={},units={},floors={},vb={},apps={},issues=[],seen=new Set();
    rows.forEach((r,i)=>{const line=i+2,sig=JSON.stringify(r);if(seen.has(sig)){issues.push([line,'صف مكرر تماماً']);return;}seen.add(sig);
      const raw=String(r['القطعة']).trim(),m=raw.match(/^(-?\d+)\/(\d+)$/),pn=m?m[2]:raw;
      if(!/^\d+$/.test(pn)){issues.push([line,'صيغة قطعة غير مفهومة: '+raw]);return;}
      const c=byBP[r['الحوض']+'/'+pn];if(!c){issues.push([line,`القطعة ${r['الحوض']}/${pn} غير موجودة في الخريطة`]);return;}
      let P=c[0];if(c.length>1){const a=c.filter(p=>Math.abs(p.area-r['المساحة الكلية'])<=p.area*.01);if(a.length!==1){issues.push([line,`قطعة ${r['الحوض']}/${pn} ملتبسة (${c.length} قطع بنفس الرقم)`]);return;}P=a[0];}
      const tot=+r['مجموع الحصص']||0,share=tot?(+r['حصة المكلف']||0)/tot:0;if(!share)issues.push([line,'حصة غير صالحة']);
      const oid='T'+r['رقم المكلف'];owners[oid]??={Owner_ID:oid,taxpayer_no:String(r['رقم المكلف']),Owner_Name:String(r['إسم المكلف']).trim(),national_id:''};
      const year=String(r['سنة التخمين']),val=+r['قيمة التخمين']||0;let target,type,bid,uid=null;
      if(String(r['نوع الملك'])==='2'){const g=bByP[P.Parcel_ID]||[];
        bid=g.length===1?g[0].Building_ID:'XL:'+P.Parcel_ID+':'+(r['رقم البناء']||1);
        if(g.length!==1&&!vb[bid])vb[bid]={Building_ID:bid,Parcel_ID:P.Parcel_ID,Building_Number:String(r['رقم البناء']||''),source:'Excel',needs_link:true,lat:P.lat,lng:P.lng};
        const fl=String(r['رقم الطابق']||(m?Math.floor(m[1]/100):0)),fid=bid+':'+fl;floors[fid]??={Floor_ID:fid,Building_ID:bid,Floor_Number:fl};
        uid=bid+':'+(r['تسلسل الشقة']||r['رقم الشقة']||raw);units[uid]??={Unit_ID:uid,Building_ID:bid,Floor_ID:fid,Floor_Number:fl,Unit_Number:String(r['رقم الشقة']||r['تسلسل الشقة']||raw),
          area:+r['المساحة المستخدمة']||0,use:r['وصف الإستعمال'],rent:+r['قيمة الإيجار']||0};target=uid;type='unit';}
      else{target=P.Parcel_ID;type='parcel';bid='P:'+P.Parcel_ID;}
      const k=oid+'|'+target;own[k]??={id:'XL:'+k,Owner_ID:oid,target_type:type,target_id:target,share:0,active:true,source:'Salfeet2026'};own[k].share+=share;
      // القيمة في السجل هي قيمة حصة المكلف؛ تُجمع لتصبح قيمة العقار الكاملة (تخمين واحد لكل عقار وسنة، لا ازدواج)
      const aid='XL:'+target+':'+year;apps[aid]??={id:aid,scope:type,Building_ID:bid,Unit_ID:uid,Appraisal_Value:0,rate_property:.17,rate_education:.07,
        status:'approved',source:'سجل الدائرة '+year,appraised_at:year+'-01-01',appraiser:'سجل ضريبة أملاك سلفيت',notes:'',active:true};apps[aid].Appraisal_Value+=val;});
    // يبقى تخمين واحد نشط لكل عقار: الأحدث سنة
    const last={};Object.values(apps).forEach(a=>{const t=a.Unit_ID||a.Building_ID;if(!last[t]||last[t].appraised_at<a.appraised_at)last[t]=a;});
    Object.values(apps).forEach(a=>{a.active=last[a.Unit_ID||a.Building_ID]===a;a.Appraisal_Value=Tax.round(a.Appraisal_Value);});
    const sameName={};Object.values(owners).forEach(o=>(sameName[Owners.normName(o.Owner_Name)]??=[]).push(o.Owner_ID));
    Object.values(sameName).filter(l=>l.length>1).forEach(l=>issues.push(['—','اسم مكرر بأرقام مكلفين مختلفة (لم يُدمج): '+l.join('، ')]));
    const res={rows:rows.length,owners:await DB.addNew('owners',Object.values(owners)),buildings_excel:await DB.addNew('buildings',Object.values(vb)),
      floors:await DB.addNew('floors',Object.values(floors)),units:await DB.addNew('units',Object.values(units)),
      ownerships:await DB.addNew('ownerships',Object.values(own)),appraisals:await DB.addNew('appraisals',Object.values(apps)),issues:issues.length};
    await DB.put('imports',{id:DB.uid(),type:'register',at:new Date().toISOString(),result:res,issues});return{res,issues};}
};
pages.import=async()=>{const n=await DB.count('parcels');
  $v.innerHTML=`<h1>استيراد البيانات</h1><p class="sub">ارفع الطبقات أولاً ثم سجل التخمين. الاستيراد يضيف فقط ولا يستبدل أي سجل موجود، ويمكن تكراره بأمان.</p>
  <div class="panel"><h2>1. طبقات GIS (ملف zip فيه Blocks وparcels وBuildings)</h2><button class="btn" id="fs">تحميل طبقات البلدية الجاهزة</button> أو ارفعي zip: <input type="file" id="fz" accept=".zip"> ${n?`<span class="tag">محمّل: ${fmt(n)} قطعة</span>`:''}</div><br>
  <div class="panel"><h2>2. سجل التخمين Excel (مثل Salfeet2026.xlsx)</h2><p><b>من المستودع (مشفّر):</b> <input type="password" id="up" placeholder="كلمة مرور السجل" ${n?'':'disabled'}> <button class="btn" id="ub" ${n?'':'disabled'}>فتح السجل</button></p><p><b>أو من الجهاز:</b> <input type="file" id="fx" accept=".xlsx,.xls" ${n?'':'disabled'}></p>${n?'':' <span class="tag warn">ارفع الطبقات أولاً</span>'}</div><br><div class="panel"><h2>3. تشفير السجل لرفعه إلى GitHub</h2><p class="sub">اختاري ملف Excel واكتبي كلمة مرور من 12 حرفاً على الأقل. يُنزَّل ملف register.enc: ارفعيه إلى المستودع، وكل موظف يفتحه بكلمة المرور من أي جهاز. التشفير يتم داخل المتصفح ولا يُرسل الملف لأي مكان.</p>
  <input type="file" id="ef" accept=".xlsx,.xls"> <input type="password" id="ep1" placeholder="كلمة المرور"> <input type="password" id="ep2" placeholder="تأكيدها"> <button class="btn" id="eb">تشفير وتنزيل</button><p id="eo"></p></div><div id="out"></div>`;
  const run=async(inp,fn)=>{const f=inp.files[0];if(!f)return;const ab=f.arrayBuffer?()=>f.arrayBuffer():async()=>null;out.innerHTML='<p>جارٍ الاستيراد… قد يستغرق دقيقة.</p>';
    try{const r=await fn(await ab());const res=r.res||r;
      out.innerHTML=`<div class="panel"><h2>النتيجة</h2><p>${Object.entries(res).map(([k,v])=>`${k}: <b>${fmt(v)}</b>`).join(' · ')}</p>${r.issues?`<button class="btn" id="xi">تصدير الملاحظات Excel</button><div class="wrap"><table><tr><th>الصف</th><th>الملاحظة</th></tr>${r.issues.slice(0,300).map(x=>`<tr><td>${x[0]}</td><td>${esc(x[1])}</td></tr>`).join('')}</table></div>`:''}</div>`;
      if(r.issues)xi.onclick=()=>{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['الصف','الملاحظة'],...r.issues]),'مراجعة');XLSX.writeFile(wb,'ملاحظات_الاستيراد.xlsx');};
      if(!r.issues)setTimeout(pages.import,1500);}catch(e){out.innerHTML=`<p>تعذر الاستيراد: ${esc(e.message)}</p>`;}};
  ub.onclick=()=>run({files:[1]},async()=>{const r=await fetch('register.enc');if(!r.ok)throw Error('الملف register.enc غير موجود في المستودع');return Import.register(await Vault.decrypt(await r.arrayBuffer(),up.value));});
  eb.onclick=async()=>{const f=ef.files[0];if(!f)return eo.textContent='اختاري ملف Excel أولاً.';if(ep1.value.length<12)return eo.textContent='كلمة المرور يجب أن تكون 12 حرفاً على الأقل.';if(ep1.value!==ep2.value)return eo.textContent='كلمتا المرور غير متطابقتين.';
    eo.textContent='جارٍ التشفير…';const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([await Vault.encrypt(await f.arrayBuffer(),ep1.value)]));a.download='register.enc';a.click();eo.textContent='تم. ارفعي register.enc إلى المستودع، واحتفظي بكلمة المرور في مكان آمن: لا يمكن استرجاعها.';};
  fz.onchange=()=>run(fz,b=>Import.layers(b));fs.onclick=()=>run({files:[1]},()=>Import.fromSite());fx.onchange=()=>run(fx,b=>Import.register(b));};
