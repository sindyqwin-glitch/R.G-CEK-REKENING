# CEK REKENING ONLINE — panduan pemula

## Isi paket
- `public/` : tampilan website untuk laptop dan HP.
- `server.js` : backend Node.js; API key tidak dikirim ke browser.
- `.env.example` : contoh konfigurasi rahasia.
- Daftar bank awal dan lima e-wallet yang tercantum dalam dokumentasi Xendit Data Services (DANA, OVO, GoPay, ShopeePay, LinkAja). Daftar bank perlu dicocokkan lagi dengan cakupan penyedia API yang Anda pilih.

## Menjalankan di laptop Windows
1. Install Node.js versi LTS dari https://nodejs.org/
2. Ekstrak ZIP ini.
3. Buka folder `cek-rekening-online` di Visual Studio Code.
4. Buka Terminal > New Terminal.
5. Jalankan `npm install`.
6. Salin `.env.example` menjadi `.env`.
7. Jalankan `npm start`.
8. Buka Chrome ke `http://localhost:3000`.

## Penting: pemeriksaan nama asli belum aktif
Website ini adalah fondasi aplikasi sungguhan, bukan database nama rekening palsu. API pencarian nama belum diaktifkan karena perlu akun merchant, persetujuan, kontrak/biaya, dan kredensial dari penyedia resmi.

- Bank: Flip menyediakan Bank Account Inquiry untuk memperoleh nama pemilik dan memeriksa rekening. Sandbox hanya memakai rekening uji, bukan data bank sungguhan. Baca https://docs.flip.id/docs/api/account-inquiry/
- Alternatif: BRIAPI memiliki dokumentasi Account Name Validation: https://developers.bri.co.id/id/docs/api-docs-account-name-validation
- E-wallet: Xendit Data Services/Iluma mendokumentasikan E-wallet Validator untuk GoPay, DANA, ShopeePay, OVO, dan LinkAja. Minta aktivasi dan dokumentasi integrasi langsung dari penyedia: https://help.xendit.co/hc/en-us/articles/14142333152793-What-product-that-Xendit-Data-Services-Provided

Jangan menaruh API key pada `public/app.js`, HTML, atau GitHub. Simpan rahasia di `.env` server. Jangan menyimpan nomor rekening/nomor HP atau hasil pencarian kecuali ada dasar hukum, pemberitahuan privasi, keamanan, dan kebutuhan yang jelas.

## Langkah integrasi berikutnya
Setelah akun penyedia disetujui, implementasikan adapter di fungsi `lookupBank()` dan `lookupWallet()` pada `server.js` mengikuti dokumentasi akun merchant. Uji hanya dengan sandbox terlebih dahulu. Normalisasikan hasil sukses menjadi:
`{ status: "found", accountName: "Nama sesuai respons provider" }`
Pastikan respons gagal tidak pernah dianggap sebagai rekening aman. Sebelum dipublikasikan, tambahkan kebijakan privasi, syarat penggunaan, logging minimal, HTTPS, validasi input, pemantauan biaya per permintaan, dan pembatasan penyalahgunaan.

## Status saat ini
- Antarmuka: siap dijalankan.
- Menu bank/e-wallet: sudah ada daftar awal.
- Server: siap dijalankan.
- Nama pemilik rekening sungguhan: BELUM AKTIF sampai integrasi resmi disetujui dan dikonfigurasi.
