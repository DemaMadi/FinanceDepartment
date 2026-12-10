/* منطق دليل أملاك المالك – مستقل عن الواجهة */
const Owners={
  // توحيد رقم الهوية: أرقام عربية/فارسية، مسافات وشرطات، أصفار بادئة → 9 خانات
  normId(v){let s=String(v??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/\D/g,'').replace(/^0+/,'');
    return s&&s.length<=9?s.padStart(9,'0'):s;},
  validId(id){if(!/^\d{9}$/.test(id))return false;let t=0;for(let i=0;i<9;i++){const d=+id[i]*(i%2+1);t+=d>9?d-9:d;}return t%10===0;},
  normName(n){return String(n??'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ًٌٍَُِّْـ]/g,'').replace(/\s+/g,' ').trim();},
  // المالك مؤكد فقط إذا كان له رقم هوية صالح؛ الاسم وحده لا يؤكد ولا يدمج
  status(o){const id=this.normId(o.national_id);return!id?'بلا رقم هوية':this.validId(id)?'مؤكد':'رقم هوية غير صالح';},
  async search(q){q=String(q).trim();if(!q)return[];const all=await DB.all('owners');const d=this.normId(q);
    if(/^[\d٠-٩۰-۹\s-]+$/.test(q))return all.filter(o=>this.normId(o.national_id)===d||String(o.Owner_ID)===q||String(o.taxpayer_no)===q);
    const n=this.normName(q);return all.filter(o=>this.normName(o.Owner_Name).includes(n));},
  // سجلات للمراجعة: أسماء متطابقة بمعرّفات مختلفة، وهويات مكررة، وبلا هوية صالحة
  async review(){const all=await DB.all('owners'),byN={},byI={};
    all.forEach(o=>{(byN[this.normName(o.Owner_Name)]??=[]).push(o);const i=this.normId(o.national_id);if(i)(byI[i]??=[]).push(o);});
    return{sameName:Object.values(byN).filter(l=>l.length>1),sameId:Object.values(byI).filter(l=>l.length>1),
      unverified:all.filter(o=>this.status(o)!=='مؤكد')};},
  async setShare(o,user,action){const old=await DB.get('ownerships',o.id);await DB.put('ownerships',o);
    await DB.put('ownership_history',{id:DB.uid(),ownership_id:o.id,Owner_ID:o.Owner_ID,target_type:o.target_type,target_id:o.target_id,
      old_share:old?old.share:null,new_share:o.share,action:action||(old?'تعديل':'إضافة'),at:new Date().toISOString(),user:user||''});},
  latest(apps,unitId){return apps.filter(a=>a.active&&(unitId?a.Unit_ID===unitId:!a.Unit_ID)).sort((a,b)=>b.appraised_at<a.appraised_at?-1:1)[0];},
  async portfolio(ownerId){
    const owner=await DB.get('owners',ownerId),links=(await DB.byIndex('ownerships','Owner_ID',ownerId)).filter(l=>l.active!==false),rows=[];
    for(const l of links){let unit=null,b=null,parcel=null;
      if(l.target_type==='unit'){unit=await DB.get('units',l.target_id);b=unit&&await DB.get('buildings',unit.Building_ID);}
      else if(l.target_type==='building')b=await DB.get('buildings',l.target_id);
      parcel=await DB.get('parcels',b?b.Parcel_ID:l.target_id);
      const floor=unit&&unit.Floor_ID?await DB.get('floors',unit.Floor_ID):null;
      const apps=await DB.byIndex('appraisals','Building_ID',b&&l.target_type!=='parcel'?b.Building_ID:'P:'+(parcel&&parcel.Parcel_ID));
      const a=this.latest(apps,unit&&unit.Unit_ID),c=a?Tax.calc(a):{Property_Tax_17:0,Education_Tax_7:0,Total_Tax:0};
      const co=await DB.byIndex('ownerships','target_id',l.target_id),sh=+l.share||0;
      rows.push({link:l,unit,b,parcel,floor,a,c,share:sh,coOwners:co.filter(x=>x.active!==false).length,
        shareSum:co.filter(x=>x.active!==false).reduce((s,x)=>s+(+x.share||0),0),
        value:a?+a.Appraisal_Value:0,shareValue:a?Tax.round(a.Appraisal_Value*sh):0,shareTax:Tax.round(c.Total_Tax*sh)});}
    const uniq=k=>new Set(rows.map(k).filter(Boolean)).size,sum=f=>Tax.round(rows.reduce((s,r)=>s+f(r),0));
    return{owner,rows,summary:{props:rows.length,buildings:uniq(r=>r.b&&r.b.Building_ID),units:uniq(r=>r.unit&&r.unit.Unit_ID),
      basins:uniq(r=>r.parcel&&r.parcel.Basin_Number),parcels:uniq(r=>r.parcel&&r.parcel.Parcel_ID),unitArea:sum(r=>r.unit?+r.unit.area||0:0),
      // كل عقار يُعد مرة واحدة لأن كل صف = ملكية واحدة لعقار مختلف؛ القيم بالحصة لا تُكرر العقار بين الشركاء
      value:sum(r=>r.value),shareValue:sum(r=>r.shareValue),p:sum(r=>r.c.Property_Tax_17*r.share),e:sum(r=>r.c.Education_Tax_7*r.share),t:sum(r=>r.shareTax)}};}
};
