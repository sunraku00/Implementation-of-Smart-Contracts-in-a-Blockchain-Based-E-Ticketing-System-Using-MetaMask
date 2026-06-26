# 🎟️ TicketChain DApp

> **Platform penjualan tiket Konser & Seminar berbasis Blockchain Ethereum**  
> Aman, transparan, anti-calo, dan terdesentralisasi — dibangun dengan Hardhat + Ethers.js v6

---

## 📋 Daftar Isi

- [Fitur Utama](#-fitur-utama)
- [Struktur Direktori](#-struktur-direktori)
- [Prasyarat](#-prasyarat)
- [Cara Menjalankan](#-cara-menjalankan)
- [Setup MetaMask](#-setup-metamask)
- [Alur Penggunaan](#-alur-penggunaan)
- [Akun Test Hardhat](#-akun-test-hardhat)
- [Developer Sandbox](#-developer-sandbox)
- [Teknologi](#-teknologi)

---

## ✨ Fitur Utama

| Fitur | Keterangan |
|---|---|
| 🎵 **Multi-tipe Acara** | Mendukung dua tipe: **Konser Musik** dan **Seminar** |
| 🔒 **Anti-Calo (Anti-Scalping)** | Maksimum **1 tiket per alamat dompet** per acara |
| 💰 **Escrow Otomatis** | Dana pembeli ditahan di kontrak — EO hanya bisa mencairkan setelah acara selesai |
| 🔄 **Refund Transparan** | Pembeli bisa refund sebelum batas waktu; refund penuh jika EO membatalkan acara |
| ✅ **Check-in Blockchain** | EO memverifikasi kehadiran dengan menandai tiket di blockchain |
| 🧪 **Developer Sandbox** | Fast-forward waktu blockchain untuk pengujian refund & penarikan dana |

---

## 📁 Struktur Direktori

```
tugasbesar/
├── antarmuka/              # Frontend (HTML, CSS, JavaScript)
│   ├── index.html          # Halaman utama DApp
│   ├── index.css           # Stylesheet premium dark-mode
│   └── app.js              # Logika interaksi UI
│
├── backend/                # Smart Contract & Hardhat
│   ├── contracts/
│   │   └── TicketChain.sol # Smart contract utama
│   ├── scripts/
│   │   └── deploy.js       # Script deployment kontrak
│   ├── test/
│   │   └── TicketChain.test.js  # Unit test (18 skenario)
│   └── hardhat.config.js   # Konfigurasi Hardhat
│
├── konektor/               # Middleware Frontend ↔ Blockchain
│   ├── connector.js        # Ethers.js v6 connector
│   └── contract-info.json  # Alamat & ABI kontrak (auto-generated)
│
├── docs/                   # Dokumentasi & proses bisnis
│   └── proses_bisnis.md
│
├── server.js               # Web server lokal (bypass CORS)
└── README.md               # Dokumen ini
```

---

## 🔧 Prasyarat

Pastikan perangkat lunak berikut sudah terinstall:

| Software | Versi Minimum | Link Download |
|---|---|---|
| **Node.js** | v18.x atau lebih baru | https://nodejs.org |
| **npm** | v9.x (bawaan Node.js) | — |
| **MetaMask** | Versi terbaru | https://metamask.io |
| **Browser** | Chrome / Firefox / Edge | — |

Cek versi yang terinstall:
```bash
node --version   # contoh: v20.11.0
npm --version    # contoh: 10.2.4
```

---

## 🚀 Cara Menjalankan

Ikuti langkah-langkah berikut **secara berurutan** di terminal/command prompt.

### Langkah 1 — Clone & Install Dependensi

```bash
# Masuk ke direktori backend
cd tugasbesar/backend

# Install semua dependensi Hardhat
npm install
```

### Langkah 2 — Jalankan Node Blockchain Lokal

Buka **Terminal 1** dan jalankan:

```bash
# Dari direktori: tugasbesar/backend
npx hardhat node
```

> ✅ Anda akan melihat daftar 20 akun test dengan saldo masing-masing 10.000 ETH.  
> ⚠️ **Biarkan terminal ini tetap berjalan.** Jangan ditutup.

### Langkah 3 — Deploy Smart Contract

Buka **Terminal 2** (terminal baru) dan jalankan:

```bash
# Dari direktori: tugasbesar/backend
npx hardhat run scripts/deploy.js --network localhost
```

Output yang diharapkan:
```
Memulai deployment TicketChain...
TicketChain berhasil dideploy ke: 0x5FbDB2315678afecb367f032d93F642f64180aa3
Informasi kontrak berhasil disimpan ke .../konektor/contract-info.json
```

> ✅ File `contract-info.json` akan otomatis dibuat di folder `konektor/`.

### Langkah 4 — Jalankan Web Server

Masih di **Terminal 2**, jalankan:

```bash
# Kembali ke direktori root
cd ..

# Jalankan web server
node server.js
```

Output yang diharapkan:
```
================================================================
  CrowdChain Web Server successfully running!
  Access the DApp in your browser at:
  👉 http://localhost:3000/antarmuka/index.html
================================================================
```

### Langkah 5 — Buka DApp di Browser

Buka browser dan akses:

```
http://localhost:3000/antarmuka/index.html
```

---

## 🦊 Setup MetaMask

Sebelum menggunakan DApp, tambahkan jaringan Hardhat Local ke MetaMask:

### Tambah Jaringan Baru

1. Buka MetaMask → klik nama jaringan di atas → **Add a network** → **Add a network manually**

2. Isi data berikut:

| Field | Nilai |
|---|---|
| **Network Name** | `Hardhat Local` |
| **New RPC URL** | `http://127.0.0.1:8545` |
| **Chain ID** | `31337` |
| **Currency Symbol** | `ETH` |

3. Klik **Save**

### Import Akun Test

1. Di MetaMask → klik ikon akun → **Import Account**
2. Pilih tipe: **Private Key**
3. Tempel private key dari tabel di bawah → klik **Import**

---

## 👤 Akun Test Hardhat

> ⚠️ **PERINGATAN:** Akun-akun ini bersifat publik. Jangan digunakan untuk jaringan nyata (Mainnet).

| Role | Alamat | Private Key |
|---|---|---|
| **EO / Penyelenggara** (Akun #0) | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |
| **Pembeli** (Akun #1) | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| **Pembeli 2** (Akun #2) | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |

---

## 🎯 Alur Penggunaan

### Sebagai Penyelenggara Acara (EO)

1. Hubungkan MetaMask dengan **Akun #0** (EO)
2. Klik **"Hubungkan Dompet"** di sidebar
3. Buka tab **"Kelola Acara (EO)"**
4. Isi form pendaftaran acara:
   - Nama acara, tipe (Konser/Seminar), harga ETH
   - Deskripsi, kuota tiket
   - Waktu mulai & batas refund
5. Klik **"Publikasikan Acara"** → konfirmasi di MetaMask

### Sebagai Pembeli Tiket

1. Ganti akun MetaMask ke **Akun #1** (Pembeli)
2. Buka tab **"Jelajahi Acara"**
3. Klik tombol **"Lihat Detail & Beli"** pada kartu acara
4. Di modal, klik **"Beli Tiket"** → konfirmasi di MetaMask
5. Cek tiket di tab **"Tiket Saya"**

### Check-in Pengunjung (EO)

1. Kembali ke **Akun #0** (EO) di MetaMask
2. Buka tab **"Kelola Acara (EO)"**
3. Di bagian **"Verifikasi Check-in"**, masukkan **ID Tiket** pembeli
4. Klik **"Check-in"** → konfirmasi di MetaMask

### Tarik Dana Penjualan (EO)

> Dana hanya bisa ditarik setelah waktu acara berlalu.

1. Gunakan **Dev Sandbox** untuk fast-forward waktu melewati waktu acara
2. Kembali ke tab **"Kelola Acara"**
3. Klik tombol **"Tarik Dana"** pada acara yang sudah selesai

### Refund Tiket (Pembeli)

1. Akun #1 → tab **"Tiket Saya"**
2. Klik **"Batalkan & Refund"** (tombol hanya muncul jika masih dalam batas waktu refund)
3. Konfirmasi di MetaMask → ETH kembali ke dompet Anda

---

## 🧪 Developer Sandbox (Fast-Forward Waktu)

Untuk keperluan pengujian, gunakan tab **Dev Sandbox** untuk mempercepat waktu blockchain:

| Tombol | Kegunaan |
|---|---|
| **+5 Menit** | Melewati batas refund pada demo (jika refund deadline = 1 mnt sebelum acara 5 mnt) |
| **+30 Menit** | Simulasi waktu singkat |
| **+1 Jam** | Simulasi menjelang acara |
| **+1 Hari** | Melewati sebagian besar deadline normal |
| **+7 Hari** | Melewati seluruh waktu acara standar |

### Skenario Demo Cepat (5 Menit)

1. EO buat acara dengan **waktu = "5 Menit lagi"** dan **refund = "1 Menit sebelum mulai"**
2. Pembeli beli tiket
3. Klik **+2 Menit** di sandbox (refund deadline terlewati)
4. Pembeli tidak bisa lagi refund
5. Klik **+5 Menit** di sandbox (acara selesai)
6. EO bisa klik **Tarik Dana**

---

## 🧪 Menjalankan Unit Test

```bash
# Dari direktori: tugasbesar/backend
npx hardhat test test/TicketChain.test.js
```

Output yang diharapkan (18 test lulus):
```
  TicketChain
    Deployment
      ✓ Harus menginisialisasi Event ID awal dengan 0
    Pembuatan Acara (Events)
      ✓ Harus sukses membuat acara Konser baru
      ✓ Harus sukses membuat acara Seminar baru
      ✓ Harus gagal jika batas refund melebihi waktu acara
    Pembelian Tiket & Anti-Scalper
      ✓ Harus sukses membeli tiket dengan nominal yang pas
      ✓ Harus gagal membeli jika dana kurang atau lebih
      ✓ Harus menolak pembelian ganda dari satu alamat dompet (Anti-Scalper)
      ✓ Harus menolak pembelian jika tiket sudah sold out
    Check-in Tiket
      ✓ Harus sukses check-in jika dilakukan oleh Penyelenggara (EO)
      ✓ Harus gagal jika check-in dilakukan oleh bukan EO
      ✓ Harus gagal jika tiket check-in dua kali
    Mekanisme Pembatalan Acara & Refund
      ✓ Harus bisa refund sebelum batas refund (refundDeadline) terlewati
      ✓ Harus gagal refund setelah batas refund (refundDeadline) terlewati
      ✓ Harus memungkinkan refund penuh jika acara dibatalkan EO walau batas refund lewat
    Penarikan Dana (Withdrawal)
      ✓ Harus menolak penarikan sebelum acara terlaksana
      ✓ Harus menyetujui penarikan setelah acara dimulai/terlaksana
      ✓ Harus menolak penarikan ganda
      ✓ Harus menolak penarikan jika acara dibatalkan

  18 passing (3s)
```

---

## 🛠️ Teknologi

| Layer | Teknologi | Versi |
|---|---|---|
| Smart Contract | Solidity | `^0.8.20` |
| Blockchain Framework | Hardhat | `2.19.5` |
| Frontend Library | Ethers.js | `6.7.0` (CDN) |
| UI | HTML5, Vanilla CSS, Vanilla JS | — |
| Web Server | Node.js `http` module | — |
| Testing | Hardhat + Chai | — |
| Fonts | Google Fonts (Outfit, Plus Jakarta Sans) | — |
| Icons | Font Awesome | `6.4.0` |

---

## ❓ Troubleshooting

### DApp tidak bisa memuat acara
- Pastikan **Hardhat node** sedang berjalan di terminal
- Pastikan **deploy** sudah dijalankan dan `contract-info.json` ada di folder `konektor/`
- Refresh browser (`Ctrl+Shift+R`)

### MetaMask tidak tersambung
- Pastikan jaringan MetaMask sudah diganti ke **Hardhat Local** (Chain ID: 31337)
- Pastikan akun sudah diimport menggunakan private key dari output `npx hardhat node`

### Transaksi gagal / ditolak MetaMask
- Pastikan akun MetaMask memiliki saldo ETH (akun test Hardhat memiliki 10.000 ETH)
- Reset akun MetaMask: Settings → Advanced → **Clear activity tab data** (jika nonce error setelah restart node)

### Port 3000 atau 8545 sudah digunakan
```bash
# Windows: cari dan matikan proses yang menggunakan port
netstat -ano | findstr :3000
taskkill /PID <PID_NUMBER> /F
```

---

## 📄 Lisensi

Proyek ini dibuat untuk keperluan **Tugas Besar Mata Kuliah Blockchain** — Semester 6.

---

*Dibuat dengan ❤️ menggunakan Hardhat + Ethers.js + Solidity*
