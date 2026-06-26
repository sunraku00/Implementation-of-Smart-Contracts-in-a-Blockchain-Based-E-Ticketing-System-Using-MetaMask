// connector.js - Penghubung Antarmuka (Frontend) dengan Smart Contract TicketChain
// Menggunakan Ethers.js v6 yang di-load dari CDN di index.html

// ─── State Variables ───────────────────────────────────────────────────────────
let provider = null;       // BrowserProvider (MetaMask) atau JsonRpcProvider (readonly)
let signer = null;         // Signer untuk transaksi write (butuh MetaMask)
let readProvider = null;   // JsonRpcProvider (readonly, tidak butuh MetaMask)
let contract = null;       // Contract instance dengan signer (untuk write)
let readContract = null;   // Contract instance readonly (untuk read tanpa MetaMask)

let contractAddress = "";
let contractABI = [];
let isContractLoaded = false;

const HARDHAT_RPC = "http://127.0.0.1:8545";

// ─── Inisialisasi Awal ─────────────────────────────────────────────────────────

/**
 * Memuat alamat & ABI kontrak dari file contract-info.json
 * Dipanggil sekali saat halaman pertama kali dibuka
 */
async function loadContractInfo() {
  if (isContractLoaded) return true;

  try {
    const response = await fetch("../konektor/contract-info.json");
    if (!response.ok) {
      throw new Error(`Gagal mengambil contract-info.json (HTTP ${response.status}). Pastikan kontrak sudah di-deploy!`);
    }
    const info = await response.json();

    if (!info.address || !info.abi || info.abi.length === 0) {
      throw new Error("Format contract-info.json tidak valid.");
    }

    contractAddress = info.address;
    contractABI = info.abi;
    isContractLoaded = true;

    // Inisialisasi read-only provider tanpa membutuhkan MetaMask
    readProvider = new window.ethers.JsonRpcProvider(HARDHAT_RPC);
    readContract = new window.ethers.Contract(contractAddress, contractABI, readProvider);

    console.log("✅ Kontrak berhasil dimuat:", contractAddress);
    return true;
  } catch (error) {
    console.error("❌ Error loadContractInfo:", error.message);
    return false;
  }
}

/**
 * Inisialisasi Ethers BrowserProvider (MetaMask) dan signer untuk transaksi
 */
async function initEthersWithSigner() {
  if (typeof window.ethereum === "undefined") {
    throw new Error("MetaMask tidak terdeteksi! Silakan install ekstensi MetaMask di browser Anda.");
  }

  provider = new window.ethers.BrowserProvider(window.ethereum);
  signer = await provider.getSigner();

  // Pastikan info kontrak sudah dimuat
  if (!isContractLoaded) {
    const loaded = await loadContractInfo();
    if (!loaded) throw new Error("Kontrak belum dimuat. Pastikan deploy sudah berjalan.");
  }

  // Buat contract instance dengan signer (untuk write)
  contract = new window.ethers.Contract(contractAddress, contractABI, signer);
  console.log("✅ MetaMask terhubung:", await signer.getAddress());
}

// ─── Fungsi Wallet ─────────────────────────────────────────────────────────────

/**
 * Meminta izin koneksi wallet ke pengguna via MetaMask
 */
async function connectWallet() {
  if (typeof window.ethereum === "undefined") {
    alert("MetaMask tidak terdeteksi!\n\nSilakan install ekstensi MetaMask di browser Anda, lalu refresh halaman ini.");
    return null;
  }

  try {
    // Minta akun dari MetaMask
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    if (!accounts || accounts.length === 0) return null;

    await initEthersWithSigner();
    return accounts[0];
  } catch (error) {
    console.error("Gagal menyambungkan wallet:", error);
    if (error.code === 4001) {
      throw new Error("Permintaan koneksi ditolak oleh pengguna.");
    }
    throw error;
  }
}

/**
 * Mendapatkan akun yang sudah ter-autorisasi (tanpa popup)
 */
async function getActiveAccount() {
  if (typeof window.ethereum === "undefined") return null;

  try {
    const accounts = await window.ethereum.request({ method: "eth_accounts" });
    if (accounts && accounts.length > 0) {
      await initEthersWithSigner();
      return accounts[0];
    }
    return null;
  } catch (error) {
    console.error("Error mendapatkan akun aktif:", error);
    return null;
  }
}

// ─── Fungsi Read (Baca dari Blockchain) ────────────────────────────────────────

/**
 * Mendapatkan kontrak yang bisa digunakan untuk read (tidak membutuhkan MetaMask)
 */
async function getReadContract() {
  if (!isContractLoaded) {
    const loaded = await loadContractInfo();
    if (!loaded) return null;
  }
  // Selalu gunakan readContract (JsonRpcProvider) agar bypass MetaMask untuk read-only calls
  return readContract;
}

/**
 * Mendapatkan daftar seluruh acara dari blockchain
 */
async function getEvents() {
  try {
    const rc = await getReadContract();
    if (!rc) return [];

    const events = await rc.getEvents();
    return events.map(e => ({
      id: Number(e.id),
      organizer: e.organizer,
      title: e.title,
      description: e.description,
      eventType: Number(e.eventType),   // 0: CONCERT, 1: SEMINAR
      price: window.ethers.formatEther(e.price),
      maxCapacity: Number(e.maxCapacity),
      ticketsSold: Number(e.ticketsSold),
      eventTime: Number(e.eventTime),
      refundDeadline: Number(e.refundDeadline),
      state: Number(e.state),           // 0: ACTIVE, 1: CANCELLED
      withdrawn: e.withdrawn
    }));
  } catch (error) {
    console.error("Gagal mengambil daftar acara:", error);
    return [];
  }
}

/**
 * Mendapatkan semua tiket milik address tertentu
 */
async function getUserTickets(userAddress) {
  try {
    const rc = await getReadContract();
    if (!rc) return [];

    const ticketIds = await rc.getUserTickets(userAddress);
    const ticketsArray = [];

    for (let i = 0; i < ticketIds.length; i++) {
      const t = await rc.tickets(ticketIds[i]);
      ticketsArray.push({
        id: Number(t.id),
        eventId: Number(t.eventId),
        owner: t.owner,
        isUsed: t.isUsed,
        isRefunded: t.isRefunded,
        purchaseTime: Number(t.purchaseTime)
      });
    }
    return ticketsArray;
  } catch (error) {
    console.error("Gagal mengambil tiket user:", error);
    return [];
  }
}

/**
 * Cek apakah user sudah membeli tiket untuk acara tertentu
 */
async function getHasPurchased(eventId, address) {
  try {
    const rc = await getReadContract();
    if (!rc) return false;
    return await rc.hasPurchased(eventId, address);
  } catch (error) {
    console.error("Gagal mengecek kepemilikan tiket:", error);
    return false;
  }
}

// ─── Fungsi Write (Transaksi ke Blockchain) ────────────────────────────────────

/**
 * Pastikan signer tersedia sebelum operasi write
 */
function requireSigner() {
  if (!contract || !signer) {
    throw new Error("Wallet belum tersambung. Harap klik 'Hubungkan Dompet' terlebih dahulu.");
  }
}

/**
 * Mendaftarkan Acara Baru (EO)
 */
async function createEvent(title, description, eventType, priceEth, maxCapacity, durationUntilEvent, durationUntilRefundDeadline) {
  requireSigner();

  // Validasi parameter
  if (durationUntilRefundDeadline < 0) {
    throw new Error("Durasi refund deadline tidak valid (negatif). Periksa selisih waktu acara dan batas refund.");
  }

  const priceWei = window.ethers.parseEther(String(priceEth));

  try {
    console.log("📤 Mengirim transaksi createEvent...", {
      title, eventType, priceEth, maxCapacity,
      durationUntilEvent, durationUntilRefundDeadline
    });
    const tx = await contract.createEvent(
      title,
      description,
      Number(eventType),
      priceWei,
      Number(maxCapacity),
      Number(durationUntilEvent),
      Number(durationUntilRefundDeadline)
    );
    console.log("⏳ Menunggu konfirmasi transaksi:", tx.hash);
    const receipt = await tx.wait();
    console.log("✅ Acara berhasil didaftarkan!", receipt);
    return receipt;
  } catch (error) {
    console.error("Gagal membuat acara:", error);
    // Parse pesan error dari revert
    const reason = error?.reason || error?.data?.message || error?.message || "Transaksi gagal";
    throw new Error(reason);
  }
}

/**
 * Membeli Tiket
 */
async function buyTicket(eventId, priceEth) {
  requireSigner();
  const priceWei = window.ethers.parseEther(String(priceEth));

  try {
    console.log(`📤 Membeli tiket untuk event #${eventId} seharga ${priceEth} ETH...`);
    const tx = await contract.buyTicket(eventId, { value: priceWei });
    console.log("⏳ Menunggu konfirmasi:", tx.hash);
    const receipt = await tx.wait();
    console.log("✅ Tiket sukses dibeli!", receipt);
    return receipt;
  } catch (error) {
    console.error("Gagal membeli tiket:", error);
    const reason = error?.reason || error?.data?.message || error?.message;
    throw new Error(reason);
  }
}

/**
 * Check-in Tiket oleh EO
 */
async function checkInTicket(ticketId) {
  requireSigner();
  try {
    const tx = await contract.checkInTicket(Number(ticketId));
    const receipt = await tx.wait();
    return receipt;
  } catch (error) {
    console.error("Gagal check-in tiket:", error);
    const reason = error?.reason || error?.data?.message || error?.message;
    throw new Error(reason);
  }
}

/**
 * Membatalkan Acara oleh EO
 */
async function cancelEvent(eventId) {
  requireSigner();
  try {
    const tx = await contract.cancelEvent(eventId);
    const receipt = await tx.wait();
    return receipt;
  } catch (error) {
    console.error("Gagal membatalkan acara:", error);
    const reason = error?.reason || error?.data?.message || error?.message;
    throw new Error(reason);
  }
}

/**
 * Refund Tiket oleh Pembeli
 */
async function refundTicket(ticketId) {
  requireSigner();
  try {
    const tx = await contract.refundTicket(Number(ticketId));
    const receipt = await tx.wait();
    return receipt;
  } catch (error) {
    console.error("Gagal melakukan refund:", error);
    const reason = error?.reason || error?.data?.message || error?.message;
    throw new Error(reason);
  }
}

/**
 * Penarikan Dana Penjualan oleh EO
 */
async function withdrawEventFunds(eventId) {
  requireSigner();
  try {
    const tx = await contract.withdrawEventFunds(eventId);
    const receipt = await tx.wait();
    return receipt;
  } catch (error) {
    console.error("Gagal menarik dana:", error);
    const reason = error?.reason || error?.data?.message || error?.message;
    throw new Error(reason);
  }
}

// ─── Fungsi Developer (Sandbox) ────────────────────────────────────────────────

/**
 * Mempercepat waktu blockchain lokal Hardhat (hanya untuk testing)
 */
async function fastForwardTime(seconds) {
  try {
    if (!readProvider) {
      throw new Error("Read provider belum siap. Pastikan local node Hardhat berjalan.");
    }
    // Kirim langsung ke Hardhat node via readProvider (bypass MetaMask)
    await readProvider.send("evm_increaseTime", [seconds]);
    await readProvider.send("evm_mine", []);
    console.log(`⏩ Waktu blockchain dipercepat ${seconds} detik.`);
    return true;
  } catch (error) {
    console.error("Gagal mempercepat waktu:", error);
    return false;
  }
}

// ─── Auto-init saat halaman dimuat ─────────────────────────────────────────────
// Langsung load contract info (readonly) tanpa menunggu MetaMask
loadContractInfo().then(ok => {
  if (!ok) {
    console.warn("⚠️ contract-info.json tidak bisa dimuat. Coba refresh setelah deploy kontrak.");
  }
});

// ─── Ekspor ke window ───────────────────────────────────────────────────────────
window.dappConnector = {
  loadContractInfo,
  connectWallet,
  getActiveAccount,
  getEvents,
  getUserTickets,
  getHasPurchased,
  createEvent,
  buyTicket,
  checkInTicket,
  cancelEvent,
  refundTicket,
  withdrawEventFunds,
  fastForwardTime,
};
