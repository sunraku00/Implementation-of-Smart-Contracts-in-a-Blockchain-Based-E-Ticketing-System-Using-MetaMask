// app.js - Logika Utama TicketChain DApp

// ─── State ─────────────────────────────────────────────────────────────────────
let activeAccount = null;
let eventsList = [];
let userTicketsList = [];
let activeEventIdForModal = null;
let blockchainNow = Math.floor(Date.now() / 1000); // fallback ke waktu lokal

// ─── Blockchain Time Helper ───────────────────────────────────────────────────
// Hardhat bisa fast-forward waktu, jadi kita harus ambil waktu dari blockchain
async function fetchBlockchainTime() {
  try {
    const rpcProvider = new window.ethers.JsonRpcProvider("http://127.0.0.1:8545");
    const block = await rpcProvider.getBlock("latest");
    if (block && block.timestamp) {
      blockchainNow = Number(block.timestamp);
    }
  } catch (err) {
    console.warn("Gagal ambil waktu blockchain, fallback ke waktu lokal:", err.message);
    blockchainNow = Math.floor(Date.now() / 1000);
  }
  return blockchainNow;
}

// ─── Element Selectors ─────────────────────────────────────────────────────────
const connectWalletBtn   = document.getElementById("connectWalletBtn");
const statusDot          = document.getElementById("statusDot");
const statusText         = document.getElementById("statusText");
const walletAddressWrapper = document.getElementById("walletAddressWrapper");
const walletAddress      = document.getElementById("walletAddress");

const navItems           = document.querySelectorAll(".nav-item");
const contentPanels      = document.querySelectorAll(".content-panel");
const pageTitleText      = document.getElementById("pageTitleText");
const pageSubtitleText   = document.getElementById("pageSubtitleText");

const eventsGrid         = document.getElementById("eventsGrid");
const eventsLoader       = document.getElementById("eventsLoader");
const emptyStateEvents   = document.getElementById("emptyStateEvents");
const filterBtns         = document.querySelectorAll(".filter-bar .filter-btn");

const myTicketsLoader    = document.getElementById("myTicketsLoader");
const emptyStateTickets  = document.getElementById("emptyStateTickets");
const myTicketsGrid      = document.getElementById("myTicketsGrid");

const createEventForm    = document.getElementById("createEventForm");
const checkInTicketIdInput = document.getElementById("checkInTicketId");
const checkInTicketBtn   = document.getElementById("checkInTicketBtn");
const eoEventsList       = document.getElementById("eoEventsList");

const detailModal        = document.getElementById("detailModal");
const closeModalBtn      = document.getElementById("closeModalBtn");
const modalBadge         = document.getElementById("modalBadge");
const modalTitle         = document.getElementById("modalTitle");
const modalOrganizer     = document.getElementById("modalOrganizer");
const modalDesc          = document.getElementById("modalDesc");
const modalPrice         = document.getElementById("modalPrice");
const modalSeats         = document.getElementById("modalSeats");
const modalTime          = document.getElementById("modalTime");
const modalRefundTime    = document.getElementById("modalRefundTime");
const buyActionArea      = document.getElementById("buyActionArea");

// ─── Toast Notification System ─────────────────────────────────────────────────
function showToast(message, type = "info", duration = 4000) {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;

  const icons = { success: "fa-circle-check", error: "fa-circle-xmark", info: "fa-circle-info", warning: "fa-triangle-exclamation" };
  toast.innerHTML = `
    <i class="fa-solid ${icons[type] || icons.info}"></i>
    <span>${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()"><i class="fa-solid fa-xmark"></i></button>
  `;
  container.appendChild(toast);
  // Trigger animation
  requestAnimationFrame(() => toast.classList.add("show"));

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 400);
  }, duration);
}

// ─── Inisialisasi Aplikasi ─────────────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", async () => {
  setupEventListeners();

  // Ambil waktu blockchain terkini
  await fetchBlockchainTime();

  // Muat daftar acara tanpa membutuhkan wallet (read-only)
  await refreshEvents();

  // Cek apakah wallet sudah pernah tersambung (auto-connect)
  try {
    const account = await window.dappConnector.getActiveAccount();
    if (account) {
      handleWalletConnected(account);
    }
  } catch (err) {
    console.warn("Auto-connect gagal:", err.message);
  }
});

// ─── Setup Event Listeners ────────────────────────────────────────────────────
function setupEventListeners() {
  connectWalletBtn.addEventListener("click", connectWallet);

  // MetaMask event listeners
  if (window.ethereum) {
    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", () => window.location.reload());
  }

  // Navigasi Tab
  navItems.forEach(item => {
    item.addEventListener("click", e => {
      e.preventDefault();
      switchTab(item.getAttribute("data-tab"), item);
    });
  });

  // Filter Acara
  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderEvents(btn.getAttribute("data-filter"));
    });
  });

  // Form EO
  createEventForm.addEventListener("submit", handleCreateEvent);
  checkInTicketBtn.addEventListener("click", handleCheckInTicket);

  // Modal
  closeModalBtn.addEventListener("click", closeModal);
  detailModal.addEventListener("click", e => {
    if (e.target === detailModal) closeModal();
  });
}

function closeModal() {
  detailModal.classList.remove("modal-visible");
  setTimeout(() => { detailModal.style.display = "none"; }, 300);
  activeEventIdForModal = null;
}

// ─── Wallet ───────────────────────────────────────────────────────────────────
async function connectWallet() {
  connectWalletBtn.disabled = true;
  connectWalletBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menghubungkan...`;

  try {
    if (typeof window.ethereum === "undefined") {
      showToast("MetaMask tidak ditemukan! Install ekstensi MetaMask terlebih dahulu.", "error", 6000);
      return;
    }
    const account = await window.dappConnector.connectWallet();
    if (account) {
      handleWalletConnected(account);
      showToast("Dompet berhasil terhubung!", "success");
      // Refresh events agar modal juga terupdate
      await refreshEvents();
      if (activeEventIdForModal !== null) {
        await openEventModal(activeEventIdForModal);
      }
    }
  } catch (err) {
    showToast("Koneksi dompet gagal: " + err.message, "error");
  } finally {
    connectWalletBtn.disabled = false;
    connectWalletBtn.innerHTML = `<i class="fa-solid fa-wallet"></i> Hubungkan Dompet`;
  }
}

async function handleAccountsChanged(accounts) {
  if (accounts.length === 0) {
    activeAccount = null;
    userTicketsList = [];
    updateWalletUI(false);
    showToast("Dompet terputus dari MetaMask.", "warning");
  } else {
    // Reinisialisasi signer untuk akun baru tanpa memicu eth_requestAccounts (karena akun sudah aktif/terpilih)
    try {
      await window.dappConnector.getActiveAccount();
    } catch (err) {
      console.warn("Gagal reinisialisasi signer:", err.message);
    }
    handleWalletConnected(accounts[0]);
    showToast("Akun berganti ke " + shortAddr(accounts[0]), "info");
  }
  await refreshEvents();
  // Refresh tiket untuk akun baru
  await refreshUserTickets();
  // Refresh panel EO jika sedang aktif
  const activeTab = document.querySelector(".nav-item.active")?.getAttribute("data-tab");
  if (activeTab === "manage-tab") renderEoEvents();
  if (activeEventIdForModal !== null) openEventModal(activeEventIdForModal);
}

function handleWalletConnected(account) {
  activeAccount = account;
  updateWalletUI(true, account);
}

function updateWalletUI(connected, account = null) {
  if (connected && account) {
    statusDot.className = "status-dot connected";
    statusText.innerText = "Terhubung";
    walletAddress.innerText = shortAddr(account);
    walletAddressWrapper.style.display = "block";
    connectWalletBtn.style.display = "none";
  } else {
    statusDot.className = "status-dot disconnected";
    statusText.innerText = "Terputus";
    walletAddressWrapper.style.display = "none";
    connectWalletBtn.style.display = "flex";
  }
}

function shortAddr(addr) {
  return `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;
}

// ─── Navigasi ─────────────────────────────────────────────────────────────────
async function switchTab(tabId, navItem) {
  navItems.forEach(i => i.classList.remove("active"));
  contentPanels.forEach(p => p.classList.remove("active"));
  navItem.classList.add("active");
  document.getElementById(tabId).classList.add("active");

  const titles = {
    "dashboard-tab": ["Jelajahi Acara", "Temukan konser musik & seminar akademis, beli tiket langsung & aman di blockchain"],
    "my-tickets-tab": ["Tiket Saya", "Koleksi tiket konser & seminar yang Anda miliki beserta status kehadirannya"],
    "manage-tab": ["Kelola Acara (EO)", "Daftarkan acara baru, verifikasi check-in pengunjung, dan tarik dana penjualan"],
    "sandbox-tab": ["Developer Sandbox", "Simulasi lompat waktu block Hardhat untuk pengujian refund & penarikan dana"],
  };

  const [title, sub] = titles[tabId] || ["", ""];
  pageTitleText.innerText = title;
  pageSubtitleText.innerText = sub;

  if (tabId === "dashboard-tab") await refreshEvents();
  else if (tabId === "my-tickets-tab") await refreshUserTickets();
  else if (tabId === "manage-tab") {
    await refreshEvents(); // sinkron state acara
    renderEoEvents();
  }
}

// ─── Acara (Events) ───────────────────────────────────────────────────────────
async function refreshEvents() {
  eventsGrid.innerHTML = "";
  eventsLoader.style.display = "flex";
  emptyStateEvents.style.display = "none";

  try {
    // Sinkronkan waktu blockchain
    await fetchBlockchainTime();
    eventsList = await window.dappConnector.getEvents();
  } catch (error) {
    console.error("Gagal mendapatkan acara:", error);
    showToast("Gagal memuat daftar acara dari blockchain.", "error");
  } finally {
    eventsLoader.style.display = "none";
    const activeFilter = document.querySelector(".filter-bar .filter-btn.active")?.getAttribute("data-filter") || "all";
    renderEvents(activeFilter);
  }
}

function renderEvents(filter = "all") {
  eventsGrid.innerHTML = "";

  let filtered = eventsList;
  if (filter === "concert") filtered = eventsList.filter(e => e.eventType === 0);
  else if (filter === "seminar") filtered = eventsList.filter(e => e.eventType === 1);

  if (filtered.length === 0) {
    emptyStateEvents.style.display = "block";
    return;
  }
  emptyStateEvents.style.display = "none";

  filtered.forEach(e => {
    const isSoldOut = e.ticketsSold >= e.maxCapacity;
    const isConcert = e.eventType === 0;
    const isCancelled = e.state === 1;

    const card = document.createElement("div");
    card.className = `event-card${isCancelled ? " cancelled-card" : ""}`;
    card.innerHTML = `
      <div class="event-card-header">
        <div class="badge-row">
          <span class="event-type-badge ${isConcert ? 'concert' : 'seminar'}">
            <i class="${isConcert ? 'fa-solid fa-guitar' : 'fa-solid fa-graduation-cap'}"></i>
            ${isConcert ? 'Konser' : 'Seminar'}
          </span>
          <span class="event-status-badge ${isCancelled ? 'cancelled' : 'active'}">
            ${isCancelled ? '✕ Batal' : '● Aktif'}
          </span>
        </div>
        <h3 title="${escHtml(e.title)}">${escHtml(e.title)}</h3>
      </div>
      <div class="event-card-body">
        <p class="event-desc">${escHtml(e.description)}</p>
        <div class="event-details-grid">
          <div class="grid-item">
            <span class="grid-label">Harga Tiket</span>
            <span class="grid-val price">Ξ ${e.price} ETH</span>
          </div>
          <div class="grid-item">
            <span class="grid-label">Sisa Kuota</span>
            <span class="grid-val capacity ${isSoldOut ? 'full' : ''}">
              ${isSoldOut ? '🔴 Habis' : `${e.maxCapacity - e.ticketsSold} Kursi`}
            </span>
          </div>
          <div class="grid-item" style="grid-column: span 2; margin-top: 0.5rem;">
            <span class="grid-label">Mulai Acara</span>
            <span class="grid-val" style="font-size:0.85rem;">${formatTimestamp(e.eventTime)}</span>
          </div>
        </div>
      </div>
      <div class="event-card-footer">
        <button class="view-event-btn" onclick="openEventModal(${e.id})">
          <i class="fa-solid fa-ticket"></i> Lihat Detail & Beli
        </button>
      </div>
    `;
    eventsGrid.appendChild(card);
  });
}

// ─── Tiket Saya ───────────────────────────────────────────────────────────────
async function refreshUserTickets() {
  myTicketsGrid.innerHTML = "";
  myTicketsLoader.style.display = "flex";
  emptyStateTickets.style.display = "none";

  if (!activeAccount) {
    myTicketsLoader.style.display = "none";
    emptyStateTickets.style.display = "block";
    emptyStateTickets.querySelector("p").innerText = "Hubungkan dompet Anda terlebih dahulu untuk melihat tiket Anda.";
    return;
  }

  try {
    userTicketsList = await window.dappConnector.getUserTickets(activeAccount);
    if (eventsList.length === 0) eventsList = await window.dappConnector.getEvents();
  } catch (err) {
    console.error("Gagal refresh tiket:", err);
    showToast("Gagal memuat tiket.", "error");
  } finally {
    myTicketsLoader.style.display = "none";
    renderUserTickets();
  }
}

function renderUserTickets() {
  myTicketsGrid.innerHTML = "";

  if (userTicketsList.length === 0) {
    emptyStateTickets.style.display = "block";
    emptyStateTickets.querySelector("p").innerText = "Anda belum memiliki tiket. Jelajahi acara aktif untuk membelinya!";
    return;
  }
  emptyStateTickets.style.display = "none";

  userTicketsList.forEach(t => {
    const relatedEvent = eventsList.find(e => e.id === t.eventId);
    if (!relatedEvent) return;

    const isConcert = relatedEvent.eventType === 0;
    const now = blockchainNow;

    let statusClass = "unused", statusLabel = "Belum Dipakai";
    if (t.isRefunded) { statusClass = "refunded"; statusLabel = "Telah Refund"; }
    else if (t.isUsed)    { statusClass = "used";     statusLabel = "Telah Masuk"; }

    const canRefund = !t.isUsed && !t.isRefunded &&
      (relatedEvent.state === 1 || (relatedEvent.state === 0 && now < relatedEvent.refundDeadline));

    const stub = document.createElement("div");
    stub.className = "ticket-stub";
    stub.innerHTML = `
      <div class="ticket-main">
        <span class="ticket-event-type">${isConcert ? '🎵 Konser Musik' : '🎓 Seminar'}</span>
        <h4 class="ticket-title" title="${escHtml(relatedEvent.title)}">${escHtml(relatedEvent.title)}</h4>
        <div class="ticket-date">
          <i class="fa-regular fa-clock"></i>
          <span>${formatTimestamp(relatedEvent.eventTime)}</span>
        </div>
        <div class="ticket-actions-row">
          <span class="ticket-id-label">ID Tiket: <span>#${t.id}</span></span>
          ${canRefund ? `<button class="ticket-refund-btn" onclick="handleRefund(${t.id})">Batalkan &amp; Refund</button>` : ''}
        </div>
      </div>
      <div class="ticket-stub-side">
        <canvas class="qr-canvas" data-ticket-id="${t.id}" data-event-id="${t.eventId}" data-owner="${t.owner}" width="100" height="100"></canvas>
        <span class="ticket-status-stub ${statusClass}">${statusLabel}</span>
      </div>
    `;
    myTicketsGrid.appendChild(stub);
  });

  // Generate QR codes setelah semua tiket dirender
  generateAllQRCodes();
}

// ─── Modal Detail & Beli ──────────────────────────────────────────────────────
async function openEventModal(eventId) {
  activeEventIdForModal = eventId;
  detailModal.style.display = "flex";
  requestAnimationFrame(() => detailModal.classList.add("modal-visible"));

  // Reset konten modal
  modalTitle.innerText = "Memuat detail...";
  modalOrganizer.innerText = "";
  modalDesc.innerText = "";
  modalPrice.innerText = "-- ETH";
  modalSeats.innerText = "-- / --";
  modalTime.innerText = "--";
  modalRefundTime.innerText = "--";
  buyActionArea.innerHTML = `<div class="buy-status-msg-box"><i class="fa-solid fa-spinner fa-spin"></i> Memuat...</div>`;

  try {
    // Selalu ambil data terbaru
    const events = await window.dappConnector.getEvents();
    const e = events.find(item => item.id === eventId);
    if (!e) { closeModal(); return; }

    const isConcert = e.eventType === 0;

    modalBadge.innerText = isConcert ? "🎵 KONSER" : "🎓 SEMINAR";
    modalBadge.className = `status-badge ${isConcert ? 'concert' : 'seminar'}`;
    modalTitle.innerText = e.title;
    modalOrganizer.innerText = e.organizer;
    modalDesc.innerText = e.description;
    modalPrice.innerText = `Ξ ${e.price} ETH`;
    modalSeats.innerText = `${e.ticketsSold} / ${e.maxCapacity} Kursi`;
    modalTime.innerText = formatTimestamp(e.eventTime);
    modalRefundTime.innerText = formatTimestamp(e.refundDeadline);

    // Render tombol aksi beli berdasarkan kondisi
    await renderBuyArea(e);

  } catch (err) {
    console.error("Gagal membuka modal:", err);
    buyActionArea.innerHTML = `<div class="buy-status-msg-box" style="color:var(--error)">Gagal memuat data acara.</div>`;
  }
}

async function renderBuyArea(e) {
  const now = blockchainNow;

  if (e.state === 1) {
    buyActionArea.innerHTML = `<div class="buy-status-msg-box" style="color:var(--error)"><i class="fa-solid fa-circle-xmark"></i> Acara ini telah dibatalkan oleh penyelenggara.</div>`;
    return;
  }
  if (now >= e.eventTime) {
    buyActionArea.innerHTML = `<div class="buy-status-msg-box"><i class="fa-solid fa-clock"></i> Penjualan ditutup. Acara sudah/sedang berlangsung.</div>`;
    return;
  }
  if (e.ticketsSold >= e.maxCapacity) {
    buyActionArea.innerHTML = `<div class="buy-status-msg-box" style="color:var(--error)"><i class="fa-solid fa-triangle-exclamation"></i> Tiket sudah habis terjual (Sold Out)!</div>`;
    return;
  }

  if (!activeAccount) {
    buyActionArea.innerHTML = `
      <button class="buy-btn-action" onclick="connectWallet()">
        <i class="fa-solid fa-wallet"></i> Hubungkan Dompet untuk Beli
      </button>
    `;
    return;
  }

  // Cek apakah sudah pernah beli
  const alreadyBought = await window.dappConnector.getHasPurchased(e.id, activeAccount);
  if (alreadyBought) {
    buyActionArea.innerHTML = `<div class="buy-status-msg-box" style="color:var(--success)"><i class="fa-solid fa-circle-check"></i> Anda sudah memiliki tiket untuk acara ini. Cek tab 'Tiket Saya'.</div>`;
    return;
  }

  // Tampilkan tombol beli
  const buyBtn = document.createElement("button");
  buyBtn.className = "buy-btn-action";
  buyBtn.id = "buyTicketActionBtn";
  buyBtn.innerHTML = `<i class="fa-solid fa-cart-shopping"></i> Beli Tiket — Ξ ${e.price} ETH`;
  buyBtn.onclick = () => handleBuyTicket(e.id, e.price);
  buyActionArea.innerHTML = "";
  buyActionArea.appendChild(buyBtn);
}

// ─── Handlers Transaksi ───────────────────────────────────────────────────────

// Beli Tiket
async function handleBuyTicket(eventId, priceEth) {
  if (!activeAccount) { showToast("Hubungkan dompet terlebih dahulu.", "warning"); return; }

  const buyBtn = document.getElementById("buyTicketActionBtn");
  if (buyBtn) {
    buyBtn.disabled = true;
    buyBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Memproses Pembelian...`;
  }

  try {
    await window.dappConnector.buyTicket(eventId, priceEth);
    showToast("🎉 Tiket berhasil dibeli! Lihat di tab 'Tiket Saya'.", "success", 5000);
    closeModal();
    await refreshEvents();
  } catch (error) {
    showToast("Pembelian gagal: " + error.message, "error", 6000);
    // Refresh modal biar tombol kembali aktif
    await openEventModal(eventId);
  }
}

// Daftarkan Acara Baru (EO)
async function handleCreateEvent(e) {
  e.preventDefault();

  if (!activeAccount) {
    showToast("Harap sambungkan dompet Anda terlebih dahulu.", "warning");
    return;
  }

  const title        = document.getElementById("eventTitle").value.trim();
  const type         = document.getElementById("eventType").value;
  const price        = document.getElementById("eventPrice").value;
  const desc         = document.getElementById("eventDesc").value.trim();
  const capacity     = document.getElementById("eventCapacity").value;
  const durationEvent  = Number(document.getElementById("durationEvent").value);
  const durationRefund = Number(document.getElementById("durationRefund").value);

  // Validasi
  if (!title || !price || !capacity || !desc) {
    showToast("Harap isi semua kolom formulir.", "warning"); return;
  }
  if (parseFloat(price) <= 0) {
    showToast("Harga tiket harus lebih dari 0 ETH.", "warning"); return;
  }
  if (parseInt(capacity) <= 0) {
    showToast("Kapasitas tiket harus lebih dari 0.", "warning"); return;
  }
  if (durationRefund >= durationEvent) {
    showToast("Batas refund tidak boleh sama atau melebihi durasi menuju acara!", "warning"); return;
  }

  // durationRefund dari form = "berapa detik SEBELUM acara" batas refund ditutup
  // Kontrak butuh: berapa detik dari SEKARANG refundDeadline terjadi
  // => durationUntilRefundDeadline = durationEvent - durationRefund
  const durationUntilRefundDeadline = durationEvent - durationRefund;

  const submitBtn = document.getElementById("submitEventBtn");
  submitBtn.disabled = true;
  submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Mendaftarkan Acara...`;

  try {
    await window.dappConnector.createEvent(
      title,
      desc,
      Number(type),
      price,
      Number(capacity),
      durationEvent,
      durationUntilRefundDeadline
    );
    showToast("✅ Acara berhasil dipublikasikan di blockchain!", "success", 5000);
    createEventForm.reset();

    await refreshEvents();
    // Pindah ke tab dashboard
    const dashNav = document.querySelector('[data-tab="dashboard-tab"]');
    switchTab("dashboard-tab", dashNav);
  } catch (error) {
    showToast("Gagal mendaftarkan acara: " + error.message, "error", 7000);
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = `<i class="fa-solid fa-bullhorn"></i> Publikasikan Acara`;
  }
}

// Check-in Tiket
async function handleCheckInTicket() {
  if (!activeAccount) { showToast("Hubungkan dompet terlebih dahulu.", "warning"); return; }

  const ticketId = checkInTicketIdInput.value;
  if (ticketId === "" || isNaN(ticketId) || Number(ticketId) < 0) {
    showToast("Masukkan ID Tiket yang valid (angka ≥ 0).", "warning"); return;
  }

  checkInTicketBtn.disabled = true;
  checkInTicketBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>`;

  try {
    await window.dappConnector.checkInTicket(ticketId);
    showToast(`✅ Tiket #${ticketId} berhasil di check-in! Pengunjung diizinkan masuk.`, "success");
    checkInTicketIdInput.value = "";
    renderEoEvents();
  } catch (error) {
    showToast("Check-in gagal: " + error.message, "error", 6000);
  } finally {
    checkInTicketBtn.disabled = false;
    checkInTicketBtn.innerHTML = `<i class="fa-solid fa-qrcode"></i> Check-in`;
  }
}

// Tarik Dana (EO)
async function handleWithdrawFunds(eventId) {
  if (!activeAccount) { showToast("Hubungkan dompet terlebih dahulu.", "warning"); return; }
  try {
    await window.dappConnector.withdrawEventFunds(eventId);
    showToast("💰 Dana penjualan berhasil ditransfer ke dompet Anda!", "success", 5000);
    await refreshEvents();
    renderEoEvents();
  } catch (error) {
    showToast("Penarikan dana gagal: " + error.message, "error", 6000);
  }
}

// Batalkan Acara (EO)
async function handleCancelEvent(eventId) {
  const confirmed = confirm("Apakah Anda yakin ingin MEMBATALKAN acara ini?\nSeluruh pembeli berhak mendapatkan refund penuh.");
  if (!confirmed) return;

  try {
    await window.dappConnector.cancelEvent(eventId);
    showToast("Acara berhasil dibatalkan. Pembeli kini dapat mengajukan refund.", "info", 5000);
    await refreshEvents();
    renderEoEvents();
  } catch (error) {
    showToast("Pembatalan acara gagal: " + error.message, "error", 6000);
  }
}

// Refund Tiket (Pembeli)
async function handleRefund(ticketId) {
  const confirmed = confirm(`Batalkan tiket #${ticketId} dan kembalikan ETH ke dompet Anda?`);
  if (!confirmed) return;

  try {
    await window.dappConnector.refundTicket(ticketId);
    showToast("✅ Tiket dibatalkan dan dana refund telah dikembalikan!", "success", 5000);
    await refreshUserTickets();
  } catch (error) {
    showToast("Refund gagal: " + error.message, "error", 6000);
  }
}

// ─── Panel EO ────────────────────────────────────────────────────────────────
function renderEoEvents() {
  eoEventsList.innerHTML = "";

  if (!activeAccount) {
    eoEventsList.innerHTML = `<p class="empty-list-text">Hubungkan dompet untuk melihat acara Anda.</p>`;
    return;
  }

  const myEvents = eventsList.filter(e => e.organizer.toLowerCase() === activeAccount.toLowerCase());

  if (myEvents.length === 0) {
    eoEventsList.innerHTML = `<p class="empty-list-text">Anda belum mendaftarkan acara apa pun.</p>`;
    return;
  }

  myEvents.forEach(e => {
    const now = blockchainNow;
    const hasStarted = now >= e.eventTime;
    const isConcert = e.eventType === 0;

    let statusLabel = "Aktif", statusColor = "var(--primary)";
    if (e.state === 1) { statusLabel = "Dibatalkan"; statusColor = "var(--error)"; }
    else if (e.withdrawn) { statusLabel = "Selesai & Lunas"; statusColor = "var(--success)"; }
    else if (hasStarted) { statusLabel = "Selesai (Belum Ditarik)"; statusColor = "var(--warning)"; }

    const canCancel   = e.state === 0 && !hasStarted;
    const canWithdraw = e.state === 0 && hasStarted && !e.withdrawn && e.ticketsSold > 0;

    const item = document.createElement("div");
    item.className = "eo-event-item";
    item.innerHTML = `
      <div class="eo-event-info">
        <h4>${escHtml(e.title)}</h4>
        <p>Tipe: <strong>${isConcert ? 'Konser' : 'Seminar'}</strong> &nbsp;|&nbsp; Terjual: <strong>${e.ticketsSold}/${e.maxCapacity} Tiket</strong></p>
        <p style="margin-top:0.25rem;">Status: <span style="color:${statusColor}; font-weight:700;">${statusLabel}</span></p>
        <p style="margin-top:0.1rem; font-size:0.75rem; color:var(--text-muted);">Mulai: ${formatTimestamp(e.eventTime)}</p>
      </div>
      <div class="eo-event-actions">
        ${canCancel   ? `<button class="eo-action-btn cancel"   onclick="handleCancelEvent(${e.id})">Batalkan</button>` : ''}
        ${canWithdraw ? `<button class="eo-action-btn withdraw" onclick="handleWithdrawFunds(${e.id})">Tarik Dana</button>` : ''}
      </div>
    `;
    eoEventsList.appendChild(item);
  });
}

// ─── Sandbox: Fast Forward Waktu ─────────────────────────────────────────────
async function fastForward(seconds) {
  if (!activeAccount) {
    showToast("Hubungkan dompet (Hardhat account) untuk menggunakan sandbox.", "warning");
    return;
  }

  const sandboxBtns = document.querySelectorAll(".sandbox-btn");
  sandboxBtns.forEach(btn => btn.disabled = true);

  try {
    const success = await window.dappConnector.fastForwardTime(seconds);
    if (success) {
      const label = seconds >= 86400 ? `${seconds/86400} Hari` : seconds >= 3600 ? `${seconds/3600} Jam` : `${Math.round(seconds/60)} Menit`;
      showToast(`⏩ Waktu blockchain dipercepat +${label}.`, "info", 3000);
      await refreshEvents();
      if (activeEventIdForModal !== null) await openEventModal(activeEventIdForModal);
      const activeTab = document.querySelector(".nav-item.active")?.getAttribute("data-tab");
      if (activeTab === "my-tickets-tab") await refreshUserTickets();
      else if (activeTab === "manage-tab") renderEoEvents();
    }
  } catch (err) {
    showToast("Fast-forward gagal: " + err.message, "error");
  } finally {
    sandboxBtns.forEach(btn => btn.disabled = false);
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatTimestamp(tsSeconds) {
  if (!tsSeconds || tsSeconds === 0) return "—";
  return new Date(tsSeconds * 1000).toLocaleString("id-ID", {
    day: "numeric", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZoneName: "short"
  });
}

function escHtml(str) {
  if (typeof str !== "string") return str;
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ─── QR Code Generator (Canvas-based) ────────────────────────────────────────
// Menghasilkan QR-like visual pattern unik berdasarkan data tiket
function generateAllQRCodes() {
  const canvases = document.querySelectorAll(".qr-canvas");
  canvases.forEach(canvas => {
    const ticketId = canvas.getAttribute("data-ticket-id");
    const eventId = canvas.getAttribute("data-event-id");
    const owner = canvas.getAttribute("data-owner");
    drawQRPattern(canvas, `TKT-${ticketId}-EVT-${eventId}-${owner}`);
  });
}

function drawQRPattern(canvas, dataString) {
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  const modules = 15; // 15x15 grid
  const cellSize = size / modules;

  // Seeded hash dari dataString untuk membuat pattern deterministik
  let hash = 0;
  for (let i = 0; i < dataString.length; i++) {
    hash = ((hash << 5) - hash) + dataString.charCodeAt(i);
    hash = hash & hash; // Convert to 32bit integer
  }

  // Background putih
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, size, size);

  // Finder patterns (3 sudut khas QR code)
  const finderSize = 3;
  drawFinderPattern(ctx, 0, 0, cellSize, finderSize);
  drawFinderPattern(ctx, modules - finderSize, 0, cellSize, finderSize);
  drawFinderPattern(ctx, 0, modules - finderSize, cellSize, finderSize);

  // Data pattern berdasarkan hash
  ctx.fillStyle = "#1a1a2e";
  let seed = Math.abs(hash);
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      // Skip finder pattern areas
      if ((row < finderSize + 1 && col < finderSize + 1) ||
          (row < finderSize + 1 && col >= modules - finderSize - 1) ||
          (row >= modules - finderSize - 1 && col < finderSize + 1)) {
        continue;
      }
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      if (seed % 3 !== 0) {
        ctx.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
      }
    }
  }
}

function drawFinderPattern(ctx, col, row, cellSize, patternSize) {
  // Outer border (hitam)
  ctx.fillStyle = "#1a1a2e";
  ctx.fillRect(col * cellSize, row * cellSize, patternSize * cellSize, patternSize * cellSize);
  // Inner white
  ctx.fillStyle = "#FFFFFF";
  const inset = cellSize * 0.6;
  ctx.fillRect(col * cellSize + inset, row * cellSize + inset,
    patternSize * cellSize - inset * 2, patternSize * cellSize - inset * 2);
  // Center dot (hitam)
  ctx.fillStyle = "#1a1a2e";
  const dotInset = cellSize * 1.2;
  ctx.fillRect(col * cellSize + dotInset, row * cellSize + dotInset,
    patternSize * cellSize - dotInset * 2, patternSize * cellSize - dotInset * 2);
}

// ─── Global Expose ────────────────────────────────────────────────────────────
window.fastForward      = fastForward;
window.openEventModal   = openEventModal;
window.handleCancelEvent  = handleCancelEvent;
window.handleWithdrawFunds = handleWithdrawFunds;
window.handleRefund     = handleRefund;
window.connectWallet    = connectWallet;
