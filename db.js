/* طبقة البيانات: IndexedDB محلياً. البنية مطابقة لجداول قاعدة بيانات مركزية لاحقاً (انظر README). */
const DB_NAME='salfit_tax', DB_VERSION=3;
const STORES={
  settings:'key',        // property_tax_rate, education_tax_rate ...
  rate_history:'id',     // {id, key, old, new, changed_at, user}
  basins:'Basin_Number', // {Basin_Number, name, geometry?}
  quarters:'Quarter_ID', // {Quarter_ID:'حوض/حي', Basin_Number, name}
  parcels:'Parcel_ID',   // Parcel_ID = حوض/حي/قطعة
   // {Parcel_ID:"حوض/قطعة", Basin_Number, Parcel_Number, area, quarter}
  buildings:'Building_ID',// Building_ID = bqpb_code من طبقة المباني، ثابت
  floors:'Floor_ID',     // {Floor_ID, Building_ID, Floor_Number, label}
  units:'Unit_ID',       // شقة/محل: {Unit_ID, Building_ID, Floor_ID, Unit_Number, area, use, Owner_ID}
  owners:'Owner_ID',     // {Owner_ID, Owner_Name, national_id, taxpayer_no}
  ownerships:'id',       // {id, Owner_ID, target_type:'parcel|building|unit', target_id, share}
  appraisals:'id',       // انظر tax.js: تخمين مع نسب مجمّدة
  imports:'id',          // سجل عمليات الاستيراد والملفات الأصلية
  ownership_history:'id',// كل إضافة/تعديل/إنهاء لملكية مع التاريخ والمستخدم
  audit:'id'
};
const INDEXES={floors:['Building_ID'],units:['Building_ID'],appraisals:['Building_ID','Unit_ID'],buildings:['Parcel_ID'],parcels:['Basin_Number','Quarter_ID'],
  ownerships:['Owner_ID','target_id'],owners:['national_id'],ownership_history:['Owner_ID']};
const DB={
  _db:null,
  open(){return this._db?Promise.resolve(this._db):new Promise((ok,no)=>{
    const r=indexedDB.open(DB_NAME,DB_VERSION);
    r.onupgradeneeded=()=>{const d=r.result;for(const[s,k]of Object.entries(STORES))if(!d.objectStoreNames.contains(s)){
      const st=d.createObjectStore(s,{keyPath:k});
      if(['floors','units','appraisals'].includes(s))st.createIndex('Building_ID','Building_ID');
      if(s==='buildings')st.createIndex('Parcel_ID','Parcel_ID');}};
    r.onsuccess=()=>ok(this._db=r.result);r.onerror=()=>no(r.error);});},
  async tx(s,mode,fn){const d=await this.open();return new Promise((ok,no)=>{const t=d.transaction(s,mode);const res=fn(t.objectStore(s));t.oncomplete=()=>ok(res&&res.result!==undefined?res.result:res);t.onerror=()=>no(t.error);});},
  all(s){return this.tx(s,'readonly',st=>st.getAll());},
  get(s,k){return this.tx(s,'readonly',st=>st.get(k));},
  put(s,v){return this.tx(s,'readwrite',st=>st.put(v));},
  putMany(s,arr){return this.tx(s,'readwrite',st=>{arr.forEach(v=>st.put(v));});},
  byIndex(s,i,v){return this.tx(s,'readonly',st=>st.index(i).getAll(v));},
  keys(s){return this.tx(s,'readonly',st=>st.getAllKeys());},
  // إضافة فقط: لا يُستبدل أي سجل موجود
  async addNew(s,arr){const k=new Set(await this.keys(s)),n=arr.filter(v=>!k.has(v[STORES[s]]));await this.putMany(s,n);return n.length;},
  clear(s){return this.tx(s,'readwrite',st=>st.clear());},
  count(s){return this.tx(s,'readonly',st=>st.count());},
  uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);},
  async exportBackup(){const out={app:'salfit_tax',version:DB_VERSION,exported_at:new Date().toISOString(),data:{}};
    for(const s of Object.keys(STORES))out.data[s]=await this.all(s);return out;}
};
