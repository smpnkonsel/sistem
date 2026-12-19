/* =====================================================
   IMPOR EXCEL/CSV + UNDUH TEMPLAT — Data Guru
   Kolom berkas: Nama Lengkap, NIP, No. HP, Jabatan, Mata Pelajaran
   - ID dokumen guru = NIP (dokumen lama dipindah ke ID NIP otomatis).
   - Guru dicocokkan lewat NIP (jika ada), atau lewat Nama.
   - Guru yang belum ada ditambahkan ke data guru.
   - Jabatan dan Mata Pelajaran disimpan di dokumen sagu_guru.
     Sel kosong tidak menghapus data yang sudah tersimpan.
   - Akun terisi otomatis:
       email = namaguru@smp.belajar.id (tanpa gelar, tanpa spasi)
       sandi = nama depan + 2 angka
   - Akun login dibuat saat tombol "Aktifkan" ditekan di halaman Akun Guru.

   Optimasi Firestore:
   - Koleksi dibaca SATU kali per impor (perlu untuk mencocokkan NIP/nama).
     Sengaja tidak di-cache antar impor: data akun (uid, aktif) bisa
     berubah dari halaman Akun Guru, dan data usang bisa merusak
     pemindahan ID dokumen.
   - Dokumen yang isinya sudah sama dengan berkas TIDAK ditulis.
   - Dokumen yang berubah hanya menulis field yang berubah.
   - Baris ganda dalam satu berkas digabung menjadi satu penulisan.
   - Pemindahan ID (acak -> NIP) hanya dilakukan bila ID memang berbeda.
===================================================== */

function ImportGuru() {
  "use strict";
  if (window.__imporObs) { window.__imporObs.disconnect(); window.__imporObs = null; }
  const lama=document.getElementById("impor-bar");
  if(lama&&lama.dataset.jenis==="guru")return;
  if(lama)lama.remove();
  const SHEET="Master Data Guru",NAMA_TEMPLAT="Template_Data_Guru.xlsx";
  const $=id=>document.getElementById(id),{toast,konfirmasi,pastikanXlsx}=ImpUmum;
  const ALIAS={
    nama:["nama lengkap","nama","nama guru"],
    nip:["nip","nip/nuptk","nuptk","no induk"],
    hp:["no. hp","no hp","hp","no. wa","no wa","telepon","no telepon","nomor hp"],
    jabatan:["jabatan","tugas","jabatan/tugas"],
    mapel:["mata pelajaran","mapel","bidang studi","mata pelajaran yang diampu"]
  };
  const URUTAN=["nama","nip","hp","jabatan","mapel"];
  const rapikan=s=>String(s??"").replace(/\s+/g," ").trim();
  const normKepala=s=>rapikan(s).toLowerCase().replace(/\s*\/\s*/g,"/");
  const bacaTabel=f=>ImpUmum.bacaTabel(f,SHEET);
  const barisKeObjek=t=>ImpUmum.barisKeObjek(t,ALIAS,URUTAN,normKepala,["nama"]);
  async function imporBerkas(file){
    if(!file)return;
    try{
      const tabel=await bacaTabel(file);if(!tabel.length)return toast("Berkas kosong.","err");
      const ix=await GuruUmum.muatIndeks(),q=GuruUmum.antrian(),lewat=[],ganti=[];
      const nipBaris=new Map();let baru=0,ubah=0,pindah=0,tetap=0;
      for(const row of barisKeObjek(tabel)){
        const raw=row.data||{},nip=rapikan(raw.nip).replace(/^'/,"").replace(/\s/g,"");
        if(nip&&nipBaris.has(nip)){lewat.push(`Baris ${row.nomor}: NIP ${nip} ganda dengan baris ${nipBaris.get(nip)}; baris ini dilewati.`);continue;}
        if(nip)nipBaris.set(nip,row.nomor);
        const hasil=GuruUmum.terapkan(ix,raw);
        if(hasil.status==="galat"){lewat.push(`Baris ${row.nomor}: ${hasil.galat}`);continue;}
        if(hasil.gantiNip&&hasil.tulis){
          const lama=hasil.tulis.hapus?hasil.tulis.hapus.id:(hasil.tulis.ref.id);
          ganti.push(`${rapikan(raw.nama)}: ${lama} -> ${nip}`);
        }
        if(hasil.status==="baru")baru++;
        else if(hasil.status==="tetap")tetap++;
        else{ubah++;if(hasil.pindah)pindah++;}
        if(hasil.tulis)q.masuk(hasil.tulis.ref,hasil.tulis.data,{hapus:hasil.tulis.hapus,uid:hasil.tulis.uid});
      }
      if(!q.size){
        if(tetap||lewat.length)return toast(`Tidak ada perubahan: ${tetap} guru sudah sesuai.${lewat.length?` ${lewat.length} baris dilewati.`:""}`,"ok");
        return toast("Tidak ada baris yang bisa diimpor.","err");
      }
      const detail=[...ganti.map(x=>"NIP diganti: "+x),...lewat];
      const pesan=`Tambah ${baru} guru baru dan perbarui ${ubah} guru. ${tetap} tetap, ${pindah} pindah ID.`+
        (ganti.length?`\n\nNIP diganti:\n${ganti.join("\n")}`:"")+
        (lewat.length?`\n\n${lewat.length} baris dilewati (termasuk NIP ganda):\n${lewat.slice(0,30).join("\n")}`:"")+
        "\n\nLanjutkan?";
      if(!await konfirmasi("Impor data guru",pesan,detail,"Impor"))return;
      await GuruUmum.simpan(q.daftar());
      toast(`${baru} guru baru, ${ubah} diperbarui, ${tetap} tidak berubah.`+(lewat.length?` ${lewat.length} baris dilewati.`:""),"ok");
      if (window.SAKTIRouter && typeof window.SAKTIRouter.refresh === "function") {
        await window.SAKTIRouter.refresh();
      } else {
        toast("Data berhasil diimpor. Buka ulang halaman Data Guru untuk melihat hasilnya.", "ok");
      }
    }catch(e){console.error("Impor guru:",e);toast("Gagal: "+(e.code||e.message||"tidak diketahui"),"err");}
    finally{const f=$("imp-berkas");if(f)f.value="";}
  }
  async function unduhTemplat(){
    try{
      const X=await pastikanXlsx(),ws=X.utils.aoa_to_sheet([["Nama Lengkap","NIP","No. HP","Jabatan","Mata Pelajaran"],["Contoh Nama, S.Pd.","198501012010011001","081234567890","Guru","Matematika"]]);
      ws["!cols"]=[{wch:30},{wch:22},{wch:18},{wch:18},{wch:24}];["B2","C2"].forEach(a=>{ws[a].t="s";ws[a].z="@"});
      const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,SHEET);X.writeFile(wb,NAMA_TEMPLAT);
    }catch(e){console.warn("XLSX gagal, unduh CSV:",e);const csv="\uFEFFNama Lengkap,NIP,No. HP,Jabatan,Mata Pelajaran\r\n\"Contoh Nama, S.Pd.\",198501012010011001,081234567890,Guru,Matematika\r\n";const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="Template_Data_Guru.csv";document.body.appendChild(a);a.click();a.remove();}
  }
  const bar=document.createElement("div");bar.id="impor-bar";bar.dataset.jenis="guru";
  bar.innerHTML='<span class="info">Impor Nama, NIP, No. HP, Jabatan, Mata Pelajaran. Akun terisi otomatis: namaguru'+GuruUmum.DOMAIN+'.</span><button type="button" class="btn2" id="imp-templat">Unduh templat Excel</button><button type="button" class="btn" id="imp-btn">Impor Excel/CSV</button><input id="imp-berkas" type="file" hidden accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel">';
  bar.querySelector("#imp-templat").onclick=unduhTemplat;bar.querySelector("#imp-btn").onclick=()=>$("imp-berkas").click();bar.querySelector("#imp-berkas").onchange=e=>imporBerkas(e.target.files[0]);
  ImpUmum.pasangBar(bar,"Data Guru");
}