/** Sistem Pelaporan Rujukan Pasien WBP - Kanwil Ditjenpas Banten
 * Backend Google Apps Script. Jalankan setupRujukanApp() satu kali sebelum deploy.
 * Script dijalankan sebagai pemilik; semua akses data wajib melewati pemeriksaan sesi/role di sini.
 */
const APP = {
  SPREADSHEET_ID: '1jmNRz8x9UGqeBo94PFqn-qm6-W7s-5YQ',
  YEAR: 2027,
  SESSION_TTL: 21600,
  SHEETS: {
    USERS: 'APP_Pengguna',
    UNITS: 'APP_UPT',
    DATA: 'APP_Rujukan',
    LOG: 'APP_LogAktivitas'
  },
  UNIT_LIST: [
    ['UPT-01','LAPAS KELAS I TANGERANG'],
    ['UPT-02','LAPAS KELAS II A CILEGON'],
    ['UPT-03','LAPAS KELAS II A SERANG'],
    ['UPT-04','LAPAS KELAS II A TANGERANG'],
    ['UPT-05','LAPAS KELAS III RANGKASBITUNG'],
    ['UPT-06','LAPAS PEMUDA KELAS II A TANGERANG'],
    ['UPT-07','LAPAS PEREMPUAN KELAS II A TANGERANG'],
    ['UPT-08','LAPAS TERBUKA KELAS II B CIANGIR'],
    ['UPT-09','LPKA KELAS I TANGERANG'],
    ['UPT-10','RUTAN KELAS I TANGERANG'],
    ['UPT-11','RUTAN KELAS II B PANDEGLANG'],
    ['UPT-12','RUTAN KELAS II B SERANG']
  ],
  DATA_HEADERS: ['ID','Tanggal Rujukan','Kode UPT','Nama WBP','Nomor Register','Perkara/Pasal','Jenis Kelamin','Usia','Status Hukum','Diagnosa','Wilayah Rujukan','Jenis Rujukan','Status Perawatan','Rumah Sakit','Nomor Surat Rujukan','Keterangan','File ID','Nama File','Dibuat Oleh','Dibuat Pada']
};

function doGet(e) {
  const page = e && e.parameter && e.parameter.page === 'login' ? 'login' : 'index';
  return HtmlService.createTemplateFromFile(page).evaluate()
    .setTitle('Pelaporan Rujukan Pasien WBP - Kanwil Ditjenpas Banten')
    .addMetaTag('viewport','width=device-width, initial-scale=1');
}
function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

/** Menyiapkan tab aplikasi tanpa menghapus tab/isi spreadsheet lama. */
function setupRujukanApp() {
  const ss = SpreadsheetApp.openById(APP.SPREADSHEET_ID);
  const props = PropertiesService.getScriptProperties();
  const userSheet = ensureSheet_(ss, APP.SHEETS.USERS, ['Username','Nama Lengkap','Peran','Kode UPT','Salt','Password Hash','Aktif','Wajib Ganti Password','Dibuat Pada']);
  ensureSheet_(ss, APP.SHEETS.UNITS, ['Kode UPT','Nama UPT','Aktif']);
  ensureSheet_(ss, APP.SHEETS.DATA, APP.DATA_HEADERS);
  ensureSheet_(ss, APP.SHEETS.LOG, ['Waktu','Username','Aktivitas','ID Data','Keterangan']);
  const unitSheet = ss.getSheetByName(APP.SHEETS.UNITS);
  // Tambahkan kode UPT yang belum ada tanpa menghapus atau menimpa data yang sudah tersimpan.
  const existingUnitCodes = new Set(unitSheet.getLastRow() >= 2
    ? unitSheet.getRange(2,1,unitSheet.getLastRow()-1,1).getValues().flat().map(String)
    : []);
  const missingUnits = APP.UNIT_LIST
    .filter(unit => !existingUnitCodes.has(unit[0]))
    .map(unit => [unit[0],unit[1],true]);
  if (missingUnits.length) {
    unitSheet.getRange(unitSheet.getLastRow()+1,1,missingUnits.length,3).setValues(missingUnits);
  }
  [userSheet,unitSheet,ss.getSheetByName(APP.SHEETS.DATA),ss.getSheetByName(APP.SHEETS.LOG)].forEach(sh=>{
    sh.setFrozenRows(1); sh.getRange(1,1,1,sh.getLastColumn()).setFontWeight('bold').setBackground('#123653').setFontColor('#ffffff');
  });
  let folderId = props.getProperty('DOCUMENT_FOLDER_ID');
  if (!folderId) {
    const folder = DriveApp.createFolder('Dokumen Rujukan WBP Banten 2027');
    folderId = folder.getId(); props.setProperty('DOCUMENT_FOLDER_ID',folderId);
  }
  let initial = 'sudah-ada';
  if (userSheet.getLastRow() < 2) {
    const username = 'KANWIL';
    const password = Utilities.getUuid().replace(/-/g,'').slice(0,16) + 'Aa!';
    const salt = Utilities.getUuid();
    userSheet.appendRow([username,'Administrator Kanwil','KANWIL','',salt,hashPassword_(password,salt),true,true,new Date()]);
    initial = 'Username: '+username+' | Password sementara: '+password;
    Logger.log('KREDENSIAL AWAL - simpan dengan aman dan segera ubah setelah login. '+initial);
  }
  props.setProperty('SPREADSHEET_ID',APP.SPREADSHEET_ID);
  return {status:'OK',spreadsheet:ss.getName(),tabs:Object.values(APP.SHEETS),documentFolderId:folderId,initialAdmin:initial};
}
function ensureSheet_(ss,name,headers) {
  let sh=ss.getSheetByName(name); if(!sh) sh=ss.insertSheet(name);
  if(sh.getLastRow()===0) {
    sh.getRange(1,1,1,headers.length).setValues([headers]);
  } else {
    const actual=sh.getRange(1,1,1,headers.length).getValues()[0].map(String);
    const mismatch=headers.some((header,i)=>actual[i]!==header);
    if(mismatch) throw new Error('Struktur kolom tab '+name+' tidak sesuai. Tidak ada data yang diubah; periksa baris judul sebelum menjalankan setup kembali.');
  }
  return sh;
}

/** Pemeriksaan struktur awal. Jalankan dari editor Apps Script setelah setupRujukanApp(). */
function validateRujukanApp() {
  const ss=SpreadsheetApp.openById(APP.SPREADSHEET_ID);
  const expected={
    [APP.SHEETS.USERS]:['Username','Nama Lengkap','Peran','Kode UPT','Salt','Password Hash','Aktif','Wajib Ganti Password','Dibuat Pada'],
    [APP.SHEETS.UNITS]:['Kode UPT','Nama UPT','Aktif'],
    [APP.SHEETS.DATA]:APP.DATA_HEADERS,
    [APP.SHEETS.LOG]:['Waktu','Username','Aktivitas','ID Data','Keterangan']
  };
  const checks=Object.keys(expected).map(name=>{
    const sh=ss.getSheetByName(name);
    if(!sh) return {sheet:name,status:'BELUM ADA'};
    const headers=sh.getRange(1,1,1,expected[name].length).getValues()[0].map(String);
    const valid=expected[name].every((h,i)=>headers[i]===h);
    return {sheet:name,status:valid?'OK':'HEADER TIDAK SESUAI',rows:Math.max(0,sh.getLastRow()-1)};
  });
  const units=getUnits_();
  const folderId=PropertiesService.getScriptProperties().getProperty('DOCUMENT_FOLDER_ID');
  let folderStatus='BELUM DIBUAT';
  if(folderId) {
    try { DriveApp.getFolderById(folderId).getName(); folderStatus='OK'; }
    catch(e) { folderStatus='FOLDER TIDAK DAPAT DIAKSES'; }
  }
  return {
    spreadsheet:ss.getName(),
    checks,
    unitCount:units.length,
    missingUnitCodes:APP.UNIT_LIST.filter(u=>!units.some(x=>x.code===u[0])).map(u=>u[0]),
    documentFolder:folderStatus,
    ready:checks.every(x=>x.status==='OK') && units.length===APP.UNIT_LIST.length && folderStatus==='OK'
  };
}
function hashPassword_(password,salt) {
  let bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,salt+'|'+password,Utilities.Charset.UTF_8);
  for(let i=0;i<1200;i++) bytes=Utilities.computeHmacSha256Signature(bytes,salt,Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes);
}
function login(username,password) {
  username=String(username||'').trim().toUpperCase(); password=String(password||'');
  if(!username||!password) throw new Error('Nama pengguna dan kata sandi wajib diisi.');
  const cache=CacheService.getScriptCache(), lockKey='login_fail_'+username;
  if(Number(cache.get(lockKey)||0)>=5) throw new Error('Terlalu banyak percobaan. Coba kembali 15 menit lagi.');
  const sh=getSheet_(APP.SHEETS.USERS), values=sh.getDataRange().getValues();
  let row=-1;
  for(let i=1;i<values.length;i++) if(String(values[i][0]).toUpperCase()===username){row=i+1;break;}
  if(row<0) {cache.put(lockKey,String(Number(cache.get(lockKey)||0)+1),900); throw new Error('Akun atau kata sandi tidak sesuai.');}
  const u=values[row-1];
  if(u[6]!==true || hashPassword_(password,String(u[4]))!==String(u[5])) {
    cache.put(lockKey,String(Number(cache.get(lockKey)||0)+1),900); throw new Error('Akun atau kata sandi tidak sesuai.');
  }
  const role=String(u[2]||'').toUpperCase(),unitCode=String(u[3]||'');
  if(!['KANWIL','UPT'].includes(role) || (role==='UPT' && !getUnits_().some(unit=>unit.code===unitCode))) {
    throw new Error('Konfigurasi akun tidak valid. Hubungi administrator Kanwil.');
  }
  cache.remove(lockKey);
  const token=Utilities.getUuid()+Utilities.getUuid();
  const profile={username:String(u[0]),fullName:String(u[1]),role:String(u[2]),unitCode:String(u[3]||''),forceChange:u[7]===true};
  cache.put('session_'+token,JSON.stringify(profile),APP.SESSION_TTL);
  log_(profile.username,'LOGIN','','Berhasil masuk');
  return {token,profile};
}
function logout(token) {
  const p=getSession_(token); CacheService.getScriptCache().remove('session_'+token);
  if(p) log_(p.username,'LOGOUT','','Keluar aplikasi'); return true;
}
function getSession_(token) {
  if(!token) throw new Error('Sesi berakhir. Silakan masuk kembali.');
  const raw=CacheService.getScriptCache().get('session_'+token);
  if(!raw) throw new Error('Sesi berakhir. Silakan masuk kembali.');
  return JSON.parse(raw);
}
function requireSession_(token,allowForcedChange) { const p=getSession_(token); if(p.forceChange && !allowForcedChange) throw new Error('Akses dibatasi. Ganti kata sandi sementara terlebih dahulu.'); return p; }
function getAppData(token) {
  const p=requireSession_(token,true), units=getUnits_();
  // Akun yang masih memakai password sementara tidak boleh menerima isi data apa pun.
  if(p.forceChange) return {profile:p,units:p.role==='KANWIL'?units:units.filter(u=>u.code===p.unitCode),records:[],serverTime:new Date().toISOString()};
  let rows=getSheet_(APP.SHEETS.DATA).getDataRange().getValues().slice(1).filter(r=>r[0]);
  if(p.role!=='KANWIL') rows=rows.filter(r=>String(r[2])===p.unitCode);
  rows.sort((a,b)=>new Date(b[1])-new Date(a[1]));
  const records=rows.map(rowToRecord_);
  return {profile:p,units:p.role==='KANWIL'?units:units.filter(u=>u.code===p.unitCode),records,serverTime:new Date().toISOString()};
}
function getUnits_() {
  const sh=getSheet_(APP.SHEETS.UNITS),v=sh.getDataRange().getValues();
  return v.slice(1).filter(r=>r[0]&&r[2]!==false).map(r=>({code:String(r[0]),name:String(r[1])}));
}
function rowToRecord_(r) {
  return {id:String(r[0]),referral_date:dateValue_(r[1]),unit_id:String(r[2]),patient_name:String(r[3]||''),register_number:String(r[4]||''),case_description:String(r[5]||''),gender:String(r[6]||''),age:r[7]||'',legal_status:String(r[8]||''),diagnosis:String(r[9]||''),referral_area:String(r[10]||''),referral_type:String(r[11]||''),care_type:String(r[12]||''),hospital_name:String(r[13]||''),letter_number:String(r[14]||''),notes:String(r[15]||''),file_id:String(r[16]||''),file_name:String(r[17]||''),created_by:String(r[18]||''),created_at:dateValue_(r[19])};
}
function dateValue_(v) { return v instanceof Date ? Utilities.formatDate(v,Session.getScriptTimeZone(),'yyyy-MM-dd') : String(v||''); }
function saveReferral(token,payload,file) {
  const p=requireSession_(token); payload=payload||{};
  const unitCode=p.role==='KANWIL'?String(payload.unit_id||''):p.unitCode;
  if(!getUnits_().some(u=>u.code===unitCode)) throw new Error('UPT tidak valid.');
  const required=['referral_date','patient_name','diagnosis','referral_type','care_type','hospital_name'];
  required.forEach(k=>{if(!String(payload[k]||'').trim()) throw new Error('Kolom wajib belum lengkap: '+k);});
  if(!isValidReferralDate_(payload.referral_date)) throw new Error('Tanggal rujukan tidak valid atau bukan tahun 2027.');
  if(!['DARURAT','TERENCANA'].includes(payload.referral_type)) throw new Error('Jenis rujukan tidak valid.');
  if(!['RAWAT JALAN','RAWAT INAP'].includes(payload.care_type)) throw new Error('Jenis perawatan tidak valid.');
  if(payload.gender && !['L','P'].includes(payload.gender)) throw new Error('Jenis kelamin tidak valid.');
  if(payload.legal_status && !['NARAPIDANA','TAHANAN','ANAK BINAAN'].includes(payload.legal_status)) throw new Error('Status hukum tidak valid.');
  if(payload.referral_area && !['DALAM KOTA','LUAR KOTA','ANTAR PROVINSI'].includes(payload.referral_area)) throw new Error('Wilayah rujukan tidak valid.');
  if(payload.age!=='' && payload.age!==null && payload.age!==undefined && (!/^\d{1,3}$/.test(String(payload.age)) || Number(payload.age)>120)) throw new Error('Usia harus berupa angka 0 sampai 120.');
  const limits={patient_name:160,register_number:60,case_description:300,diagnosis:500,hospital_name:180,letter_number:100,notes:2000};
  Object.keys(limits).forEach(k=>{if(String(payload[k]||'').length>limits[k]) throw new Error('Kolom '+k+' terlalu panjang.');});
  let fileId='',fileName='';
  if(file && file.data) {
    const bytes=Utilities.base64Decode(String(file.data).split(',').pop());
    if(bytes.length>10*1024*1024) throw new Error('Ukuran dokumen maksimal 10 MB.');
    const mime=String(file.mimeType||'').toLowerCase();
    if(!['application/pdf','image/jpeg','image/png'].includes(mime)) throw new Error('Format dokumen harus PDF, JPG, atau PNG.');
    fileName=String(file.name||'dokumen').replace(/[^a-zA-Z0-9._-]/g,'_').slice(0,120);
    const ext=(fileName.split('.').pop()||'').toLowerCase();
    const allowedExt={ 'application/pdf':['pdf'], 'image/jpeg':['jpg','jpeg'], 'image/png':['png'] };
    if(!allowedExt[mime].includes(ext)) throw new Error('Ekstensi file tidak sesuai dengan jenis dokumen.');
    const folder=DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('DOCUMENT_FOLDER_ID'));
    const unitFolder=getOrCreateFolder_(folder,unitCode);
    const blob=Utilities.newBlob(bytes,mime,fileName);
    fileId=unitFolder.createFile(blob).getId();
  }
  const id=Utilities.getUuid(), now=new Date();
  // Kunci penulisan mencegah dua petugas menulis pada waktu bersamaan.
  const lock=LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    getSheet_(APP.SHEETS.DATA).appendRow([id,payload.referral_date,unitCode,String(payload.patient_name).trim(),payload.register_number||'',payload.case_description||'',payload.gender||'',payload.age||'',payload.legal_status||'',String(payload.diagnosis).trim(),payload.referral_area||'',payload.referral_type,payload.care_type,payload.hospital_name,payload.letter_number||'',payload.notes||'',fileId,fileName,p.username,now]);
    log_(p.username,'TAMBAH RUJUKAN',id,unitCode+' | '+payload.patient_name);
  } finally {
    lock.releaseLock();
  }
  return {ok:true,id};
}
function isValidReferralDate_(value) {
  const s=String(value||''),m=s.match(/^(2027)-(\d{2})-(\d{2})$/);
  if(!m) return false;
  const y=Number(m[1]),month=Number(m[2]),day=Number(m[3]);
  const d=new Date(Date.UTC(y,month-1,day));
  return d.getUTCFullYear()===y && d.getUTCMonth()===month-1 && d.getUTCDate()===day;
}
function getOrCreateFolder_(parent,name) { const it=parent.getFoldersByName(name); return it.hasNext()?it.next():parent.createFolder(name); }
function deleteReferral(token,id) {
  const p=requireSession_(token), sh=getSheet_(APP.SHEETS.DATA), v=sh.getDataRange().getValues();
  for(let i=1;i<v.length;i++) if(String(v[i][0])===String(id)) {
    if(p.role!=='KANWIL' && String(v[i][2])!==p.unitCode) throw new Error('Anda tidak berwenang menghapus data UPT lain.');
    if(v[i][16]) { try { DriveApp.getFileById(String(v[i][16])).setTrashed(true); } catch(e) {} }
    sh.deleteRow(i+1); log_(p.username,'HAPUS RUJUKAN',id,'Data dihapus'); return true;
  }
  throw new Error('Data tidak ditemukan.');
}
function getDocument(token,id) {
  const p=requireSession_(token), rows=getSheet_(APP.SHEETS.DATA).getDataRange().getValues();
  const r=rows.slice(1).find(x=>String(x[16])===String(id));
  if(!r) throw new Error('Dokumen tidak ditemukan.');
  if(p.role!=='KANWIL' && String(r[2])!==p.unitCode) throw new Error('Tidak berwenang membuka dokumen ini.');
  const f=DriveApp.getFileById(id), blob=f.getBlob();
  return {name:f.getName(),mimeType:blob.getContentType(),data:Utilities.base64Encode(blob.getBytes())};
}
function changePassword(token,currentPassword,newPassword) {
  const p=requireSession_(token,true);
  if(String(newPassword||'').length<12) throw new Error('Kata sandi baru minimal 12 karakter.');
  const sh=getSheet_(APP.SHEETS.USERS),v=sh.getDataRange().getValues();
  for(let i=1;i<v.length;i++) if(String(v[i][0])===p.username) {
    if(hashPassword_(String(currentPassword),String(v[i][4]))!==String(v[i][5])) throw new Error('Kata sandi saat ini salah.');
    const salt=Utilities.getUuid(); sh.getRange(i+1,5,1,5).setValues([[salt,hashPassword_(String(newPassword),salt),true,false,new Date()]]);
    p.forceChange=false; CacheService.getScriptCache().put('session_'+token,JSON.stringify(p),APP.SESSION_TTL);
    log_(p.username,'GANTI PASSWORD','','Kata sandi diperbarui'); return true;
  }
  throw new Error('Akun tidak ditemukan.');
}
function createOperator(token,username,fullName,unitCode,password) {
  const p=requireSession_(token); if(p.role!=='KANWIL') throw new Error('Hanya administrator Kanwil yang dapat membuat akun.');
  username=String(username||'').trim().toUpperCase(); fullName=String(fullName||'').trim(); password=String(password||'');
  if(!/^[A-Z0-9._-]{4,30}$/.test(username)) throw new Error('Username 4-30 karakter: huruf, angka, titik, garis bawah atau strip.');
  if(fullName.length<3 || password.length<12) throw new Error('Nama wajib diisi dan password minimal 12 karakter.');
  if(!getUnits_().some(u=>u.code===unitCode)) throw new Error('Kode UPT tidak valid.');
  const lock=LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh=getSheet_(APP.SHEETS.USERS),v=sh.getDataRange().getValues();
    if(v.slice(1).some(r=>String(r[0]).toUpperCase()===username)) throw new Error('Username sudah digunakan.');
    const salt=Utilities.getUuid();
    sh.appendRow([username,fullName,'UPT',unitCode,salt,hashPassword_(password,salt),true,true,new Date()]);
    log_(p.username,'BUAT AKUN UPT','',username+' - '+unitCode);
  } finally {
    lock.releaseLock();
  }
  return true;
}
function log_(username,action,id,detail) { getSheet_(APP.SHEETS.LOG).appendRow([new Date(),username,action,id,detail]); }
function getSheet_(name) {
  const ss=SpreadsheetApp.openById(APP.SPREADSHEET_ID),sh=ss.getSheetByName(name);
  if(!sh) throw new Error('Tab '+name+' belum tersedia. Jalankan setupRujukanApp() terlebih dahulu.');
  return sh;
}
