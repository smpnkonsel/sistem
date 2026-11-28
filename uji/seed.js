module.exports=function seed(){
 const S={};const kls=['VII A','VII B','VIII A','VIII B','IX A','IX B'],mp=['Matematika','IPA','IPS','Bahasa Indonesia','Bahasa Inggris','PJOK','Informatika','Seni Budaya','PAI','PPKn'];
 const ta='2026/2027';const sem='Ganjil';
 S.sagu_sekolah={profil:{nama:'SMPN Uji',npsn:'1',alamat:'Jl. A',kopDinas:'PEMKAB X\nDINAS PENDIDIKAN',kepala:'Budi',nipKepala:'1',kabupaten:'X'},publik:{daftarOrtu:true,tema:{aksen:'hijau'}}};
 S.sagu_pengaturan={utama:{ta,sem,batasHadir:75,batasPoin:50}};
 S.sagu_setup={done:{x:1}};
 S.sagu_users={A1:{uid:'A1',role:'admin_sekolah',nama:'Admin',email:'a@x',aktif:true},G1:{uid:'G1',role:'guru',nama:'Guru Satu',email:'g1@x',aktif:true,guruDocId:'g1',kelasAkses:[],pasangan:[]},G2:{uid:'G2',role:'guru',nama:'Guru Dua',email:'g2@x',aktif:true,guruDocId:'g2'},O1:{uid:'O1',role:'wali_murid',nama:'Ortu',email:'o@x',aktif:true,anak:[{nis:'1001',nama:'Siswa 1',kelas:'VII A'}],anakNis:['1001']}};
 S.sagu_guru={g1:{nama:'Guru Satu',uid:'G1',aktif:true,sandi:'abc'},g2:{nama:'Guru Dua',uid:'G2',aktif:true,sandi:'def'},g3:{nama:'Guru Tiga',aktif:false}};
 S.sagu_kelas={};kls.forEach(k=>S.sagu_kelas[k.replace(' ','_')]={nama:k,wali:k=='VII A'?'Guru Satu':'',waliId:k=='VII A'?'G1':''});
 S.sagu_mapel={};mp.forEach((m,i)=>S.sagu_mapel['m'+i]={nama:m,kategori:'Mata Pelajaran',jam:4});
 S.sagu_siswa={};let n=1001;kls.forEach(k=>{for(let i=0;i<22;i++){S.sagu_siswa[''+n]={nis:''+n,nama:'Siswa '+(n-1000),kelas:k,jk:i%2?'L':'P',hp:'0812'+n};n++}});
 S.sagu_penugasan={};
 [['VII A','Matematika'],['VII B','Matematika'],['VIII A','IPA']].forEach(([k,m],i)=>S.sagu_penugasan['p'+i]={jenis:'mapel',guruId:'G1',guru:'Guru Satu',kelas:k,mapel:m,ta});
 [['1002'],['1003'],['1004']].forEach(([s],i)=>S.sagu_penugasan['w'+i]={jenis:'wali_siswa',guruId:'G1',nis:s,nama:S.sagu_siswa[s].nama,kelas:'VII A',ta});
 S.sagu_penugasan.q1={jenis:'mapel',guruId:'G2',guru:'Guru Dua',kelas:'IX A',mapel:'IPS',ta};
 S.sagu_jadwal={};const hari=['Senin','Selasa','Rabu','Kamis','Jumat'];
 [['VII A','Matematika'],['VII B','Matematika'],['VIII A','IPA']].forEach(([k,m],i)=>hari.forEach((h,j)=>S.sagu_jadwal['j'+i+j]={hari:h,jam:'07.00-08.20',mulai:'07.00',selesai:'08.20',pid:'pid'+i+j,nJP:2,kelas:k,mapel:m,guruId:'G1',guru:'Guru Satu'}));
 S.sagu_kalender={k1:{tanggal:'2026-12-25',jenis:'Libur',ket:'Natal'}};
 S.sagu_kktp={};
 const d=new Date(),iso=x=>x.toISOString().slice(0,10);
 S.sagu_nilai={};let c=0;['VII A','VII B'].forEach(k=>Object.values(S.sagu_siswa).filter(s=>s.kelas==k).forEach(s=>['Formatif','Sumatif','STS','SAS'].forEach(j=>{S.sagu_nilai['n'+(c++)]={kelas:k,mapel:'Matematika',jenis:j,tp:j=='Formatif'?'LM 1 - TG 1':j=='Sumatif'?'UH 1':'',nis:s.nis,nama:s.nama,nilai:60+(c%40),guruId:'G1',guru:'Guru Satu',ta,sem}})));
 S.sagu_presensi={};c=0;Object.values(S.sagu_siswa).filter(s=>s.kelas=='VII A').forEach(s=>{for(let k=0;k<10;k++){const t=new Date(d);t.setDate(t.getDate()-k);S.sagu_presensi['p'+(c++)]={tanggal:iso(t),kelas:'VII A',mapel:'Matematika',nis:s.nis,nama:s.nama,status:k%5?'Hadir':'Sakit',guruId:'G1',ta,sem}}});
 S.sagu_pelanggaran={pl1:{tanggal:iso(d),kelas:'VII A',nis:'1001',nama:'Siswa 1',jenis:'1. X',keterangan:'Terlambat',poin:60,guruId:'G1',ta,sem}};
 S.sagu_jurnal={};S.sagu_jurnal_tugas={};S.sagu_catatan={};S.sagu_remedial={};S.sagu_pengayaan={};S.sagu_materi={};S.sagu_tp={};S.sagu_evaluasi={};S.sagu_piket={};S.sagu_rapor={};S.sagu_rchk={};S.sagu_pesan={ps1:{nis:'1001',nama:'Siswa 1',kelas:'VII A',pesan:'Halo',tanggal:iso(d),dari:'Kepala Sekolah',peran:'admin',guruId:'A1',ta,sem}};S.sagu_surat={};S.sagu_pendaftaran={};
 return S}
