/* منطق الضرائب – مستقل عن الخريطة والواجهة */
const TAX_DEFAULTS={property_tax_rate:0.17,education_tax_rate:0.07};
const Tax={
  async rates(){const r={...TAX_DEFAULTS};for(const k in r){const s=await DB.get('settings',k);if(s)r[k]=s.value;}return r;},
  async setRate(key,value,user){const old=(await this.rates())[key];
    await DB.put('settings',{key,value});
    await DB.put('rate_history',{id:DB.uid(),key,old,new:value,changed_at:new Date().toISOString(),user:user||''});},
  round(n){return Math.round(n*100)/100;},
  // الحساب يستخدم النسب المجمّدة في سجل التخمين نفسه، لذلك لا تتغير الحسابات التاريخية بتغيير الإعدادات
  calc(a){const v=+a.Appraisal_Value||0;const p=this.round(v*a.rate_property),e=this.round(v*a.rate_education);
    return{Property_Tax_17:p,Education_Tax_7:e,Total_Tax:this.round(p+e)};},
  async newAppraisal(f){const r=await this.rates();
    return{id:DB.uid(),scope:f.scope,/* building | unit */Building_ID:f.Building_ID,Unit_ID:f.Unit_ID||null,
      Appraisal_Value:+f.Appraisal_Value,rate_property:r.property_tax_rate,rate_education:r.education_tax_rate,
      status:'draft',/* draft | approved */appraised_at:f.date||new Date().toISOString().slice(0,10),
      appraiser:f.appraiser||'',notes:f.notes||'',active:true};},
  // منع الازدواج: إذا كان للمبنى تخمين شقق معتمد، يُستبعد تخمين المبنى الكامل من المجاميع
  effective(apps){const byB={};apps.filter(a=>a.active&&a.status==='approved').forEach(a=>(byB[a.Building_ID]??=[]).push(a));
    return Object.values(byB).flatMap(l=>l.some(a=>a.scope==='unit')?l.filter(a=>a.scope==='unit'):l);},
  totals(apps){return this.effective(apps).reduce((t,a)=>{const c=this.calc(a);t.value+=+a.Appraisal_Value;
    t.p+=c.Property_Tax_17;t.e+=c.Education_Tax_7;t.t+=c.Total_Tax;return t;},{value:0,p:0,e:0,t:0});}
};
