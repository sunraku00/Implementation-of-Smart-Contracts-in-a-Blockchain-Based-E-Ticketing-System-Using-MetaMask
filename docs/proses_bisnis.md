# Dokumentasi Proses Bisnis DApp TicketChain (Sistem Penjualan Tiket Konser & Seminar Aman)

Aplikasi **TicketChain** adalah platform penjualan tiket konser dan seminar terdesentralisasi berbasis Smart Contract yang berjalan di atas Ethereum (Hardhat). Platform ini dirancang untuk mengatasi masalah pemalsuan tiket, percaloan (scalping), dan penipuan pengembalian dana (refund) dengan memanfaatkan transparansi blockchain.

---

## 1. Peran Pengguna (Actors)
*   **Penyelenggara Acara (Event Organizer - EO)**: Pengguna yang mendaftarkan acara (konser atau seminar), mengatur kuota tiket, harga tiket, dan memverifikasi tiket di pintu masuk (*check-in*).
*   **Pembeli Tiket (Buyer)**: Pengguna yang membeli tiket dengan mengirimkan Ether sesuai harga tiket, dapat mengajukan refund sebelum batas waktu, dan melakukan check-in saat acara berlangsung.
*   **Sistem (Smart Contract)**: Pengelola tiket, penampung dana (escrow) tiket sebelum acara selesai, dan pelaksana aturan refund otomatis.

---

## 2. Alur Utama Aplikasi (Workflow)

```mermaid
graph TD
    A[EO Mendaftarkan Acara Konser/Seminar] --> B[Tiket tersedia untuk Dibeli]
    B --> C{Pembeli Membeli Tiket}
    C -->|Kirim ETH sesuai Harga| D[Tiket dicetak di Blockchain]
    
    D --> E{Hari Pelaksanaan Acara}
    E -->|EO Membatalkan Acara| F[Pembeli dapat Refund 100% Dana]
    E -->|Pembeli Check-in di Venue| G[EO memverifikasi tiket di Blockchain]
    G --> H[Tiket ditandai terpakai & Dana rilis ke EO setelah acara]
    
    D --> I{Pembeli Batal Hadir?}
    I -->|Sebelum Batas Refund| J[Pembeli mengajukan Refund otomatis]
    I -->|Melewati Batas Refund| K[Refund ditolak dana dikunci]
```

### Tahap 1: Registrasi Acara (Event Creation)
1. EO memasukkan detail acara:
   * **Nama & Deskripsi Acara**.
   * **Jenis Acara**: `KONSER` atau `SEMINAR`.
   * **Harga Tiket** dalam Ether.
   * **Kapasitas Maksimal (Kuota)**.
   * **Batas Waktu Refund (Refund Deadline)**: Waktu batas akhir donatur/pembeli membatalkan pesanan (misal: 24 jam sebelum acara dimulai).
   * **Waktu Mulai Acara (Event Time)**.
2. Acara terdaftar di Smart Contract dengan status `AKTIF`.

### Tahap 2: Pembelian Tiket (Ticket Purchase)
1. Pembeli memilih acara dan jenis tiket yang ingin dibeli.
2. Pembeli melakukan transaksi dengan mengirimkan Ether sesuai harga tiket.
3. Smart contract memvalidasi:
   * Kuota tiket masih tersedia.
   * Waktu penjualan belum melewati waktu mulai acara.
   * Nominal Ether yang dikirim pas.
4. Jika valid, contract mencatat kepemilikan tiket dan menetapkan **Ticket ID** unik.
5. Dana pembelian disimpan di Smart Contract (Escrow) untuk sementara waktu demi keamanan pembeli.

### Tahap 3: Pencegahan Percaloan (Anti-Scalping)
Untuk memastikan tiket dijual secara adil dan aman:
* **Tiket Bersifat Non-Transferable**: Tiket terikat langsung dengan alamat dompet pembeli (`owner`) sehingga calo tidak dapat memindahkan tiket ke orang lain di luar platform.
* *Alternatif (Pilihan)*: Tiket dapat dijual kembali hanya melalui Smart Contract dengan batasan harga maksimal sama dengan harga asli beli, mencegah keuntungan dari scalping.

### Tahap 4: Verifikasi & Check-in di Lokasi Acara
1. Saat tiba di lokasi acara (venue), pembeli menunjukkan alamat dompet atau ID tiket mereka.
2. EO memverifikasi tiket tersebut melalui aplikasi antarmuka dengan memanggil fungsi `checkInTicket`.
3. Smart contract mengubah status tiket menjadi `TERPAKAI` (used) dan mencatat kehadiran.
4. Ini mencegah tiket yang sama digunakan dua kali (anti-double entry).

### Tahap 5: Rilis Dana & Pembatalan Acara (Refund)
* **Kasus A: Acara Berjalan Lancar**
  * Setelah acara selesai, EO dapat menarik dana penjualan tiket yang tersimpan di contract.
* **Kasus B: Pembatalan oleh Pembeli (Refund Mandiri)**
  * Pembeli dapat membatalkan tiketnya **sebelum** batas waktu refund (Refund Deadline) yang diatur oleh EO.
  * Uang pembelian tiket akan dikembalikan 100% secara otomatis ke dompet pembeli, dan tiket tersebut dibatalkan (dihapus/dinonaktifkan).
* **Kasus C: Acara Dibatalkan oleh EO**
  * Jika karena keadaan darurat EO membatalkan acara, status acara berubah menjadi `DIBATALKAN`.
  * Seluruh pembeli tiket berhak mengklaim pengembalian dana 100% kapan saja.
