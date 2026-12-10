/* تشفير السجل قبل رفعه إلى GitHub: AES-GCM 256 بمفتاح مشتق من كلمة المرور (PBKDF2-SHA256، 310,000 تكرار).
   الملف المشفّر لا يُقرأ بدون كلمة المرور حتى لو حمّله أي شخص من المستودع. */
const Vault={
  async key(pass,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);},
  async encrypt(buf,pass){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await this.key(pass,salt),buf));
    const out=new Uint8Array(4+16+12+c.length);out.set(new TextEncoder().encode('SLF1'));out.set(salt,4);out.set(iv,20);out.set(c,32);return out;},
  async decrypt(buf,pass){const b=new Uint8Array(buf);if(new TextDecoder().decode(b.slice(0,4))!=='SLF1')throw Error('الملف ليس سجلاً مشفّراً من هذا النظام');
    try{return await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(20,32)},await this.key(pass,b.slice(4,20)),b.slice(32));}catch(e){throw Error('كلمة المرور غير صحيحة');}}
};
