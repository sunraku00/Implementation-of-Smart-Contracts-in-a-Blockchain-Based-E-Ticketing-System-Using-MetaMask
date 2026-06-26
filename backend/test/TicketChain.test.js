const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TicketChain", function () {
  let TicketChain;
  let ticketChain;
  let owner;
  let organizer;
  let buyer1;
  let buyer2;
  let addrs;

  beforeEach(async function () {
    [owner, organizer, buyer1, buyer2, ...addrs] = await ethers.getSigners();
    TicketChain = await ethers.getContractFactory("TicketChain");
    ticketChain = await TicketChain.deploy();
  });

  describe("Deployment", function () {
    it("Harus menginisialisasi Event ID awal dengan 0", async function () {
      expect(await ticketChain.nextEventId()).to.equal(0);
    });
  });

  describe("Pembuatan Acara (Events)", function () {
    it("Harus sukses membuat acara Konser baru", async function () {
      const tx = await ticketChain.connect(organizer).createEvent(
        "Rock Concert 2026",
        "Konser rock terbesar tahun ini",
        0, // EventType.CONCERT
        ethers.parseEther("0.1"), // Harga 0.1 ETH
        100, // Kapasitas 100
        86400, // Acara mulai dalam 1 hari
        43200 // Batas refund 12 jam
      );

      const myEvent = await ticketChain.events(0);
      expect(myEvent.title).to.equal("Rock Concert 2026");
      expect(myEvent.eventType).to.equal(0); // CONCERT
      expect(myEvent.price).to.equal(ethers.parseEther("0.1"));
      expect(myEvent.maxCapacity).to.equal(100);
      expect(myEvent.organizer).to.equal(organizer.address);
    });

    it("Harus sukses membuat acara Seminar baru", async function () {
      await ticketChain.connect(organizer).createEvent(
        "AI Seminar",
        "Seminar kecerdasan buatan",
        1, // EventType.SEMINAR
        ethers.parseEther("0.05"),
        50,
        3600,
        1800
      );

      const myEvent = await ticketChain.events(0);
      expect(myEvent.title).to.equal("AI Seminar");
      expect(myEvent.eventType).to.equal(1); // SEMINAR
    });

    it("Harus gagal jika batas refund melebihi waktu acara", async function () {
      await expect(
        ticketChain.connect(organizer).createEvent(
          "Gagal",
          "Deskripsi",
          0,
          3600,
          10,
          3600,
          3601 // Batas refund 3601 detik > waktu acara 3600 detik
        )
      ).to.be.revertedWith("Batas refund tidak boleh melebihi waktu acara");
    });
  });

  describe("Pembelian Tiket & Anti-Scalper", function () {
    beforeEach(async function () {
      // Buat Konser harga 0.1 ETH, kuota 2
      await ticketChain.connect(organizer).createEvent(
        "Konser Intim",
        "Musik akustik",
        0,
        ethers.parseEther("0.1"),
        2,
        3600,
        1800
      );
    });

    it("Harus sukses membeli tiket dengan nominal yang pas", async function () {
      await ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("0.1") });
      
      const ticket = await ticketChain.tickets(0);
      expect(ticket.eventId).to.equal(0);
      expect(ticket.owner).to.equal(buyer1.address);
      expect(ticket.isUsed).to.be.false;
      expect(ticket.isRefunded).to.be.false;

      const myEvent = await ticketChain.events(0);
      expect(myEvent.ticketsSold).to.equal(1);
    });

    it("Harus gagal membeli jika dana kurang atau lebih", async function () {
      await expect(
        ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("0.05") })
      ).to.be.revertedWith("Nominal ETH yang dikirim tidak sesuai");

      await expect(
        ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("0.15") })
      ).to.be.revertedWith("Nominal ETH yang dikirim tidak sesuai");
    });

    it("Harus menolak pembelian ganda dari satu alamat dompet (Anti-Scalper)", async function () {
      await ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("0.1") });
      
      await expect(
        ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("0.1") })
      ).to.be.revertedWith("Anda sudah membeli tiket untuk acara ini");
    });

    it("Harus menolak pembelian jika tiket sudah sold out", async function () {
      await ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("0.1") });
      await ticketChain.connect(buyer2).buyTicket(0, { value: ethers.parseEther("0.1") }); // Kuota 2 habis

      const buyer3 = addrs[0];
      await expect(
        ticketChain.connect(buyer3).buyTicket(0, { value: ethers.parseEther("0.1") })
      ).to.be.revertedWith("Tiket sudah habis terjual");
    });
  });

  describe("Check-in Tiket", function () {
    beforeEach(async function () {
      await ticketChain.connect(organizer).createEvent(
        "Konser Rock",
        "Rock",
        0,
        ethers.parseEther("0.2"),
        10,
        3600,
        1800
      );
      await ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("0.2") });
    });

    it("Harus sukses check-in jika dilakukan oleh Penyelenggara (EO)", async function () {
      await ticketChain.connect(organizer).checkInTicket(0);
      const ticket = await ticketChain.tickets(0);
      expect(ticket.isUsed).to.be.true;
    });

    it("Harus gagal jika check-in dilakukan oleh bukan EO", async function () {
      await expect(
        ticketChain.connect(buyer1).checkInTicket(0)
      ).to.be.revertedWith("Hanya penyelenggara acara yang bisa check-in");
    });

    it("Harus gagal jika tiket check-in dua kali", async function () {
      await ticketChain.connect(organizer).checkInTicket(0);
      await expect(
        ticketChain.connect(organizer).checkInTicket(0)
      ).to.be.revertedWith("Tiket sudah digunakan sebelumnya");
    });
  });

  describe("Mekanisme Pembatalan Acara & Refund", function () {
    beforeEach(async function () {
      await ticketChain.connect(organizer).createEvent(
        "Seminar Blockchain",
        "Belajar Solidity",
        1,
        ethers.parseEther("0.1"),
        10,
        3600, // Acara mulai dalam 1 jam
        1800 // Batas refund 30 menit
      );
      await ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("0.1") });
    });

    it("Harus bisa refund sebelum batas refund (refundDeadline) terlewati", async function () {
      const initialBalance = await ethers.provider.getBalance(buyer1.address);
      
      const tx = await ticketChain.connect(buyer1).refundTicket(0);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;

      const finalBalance = await ethers.provider.getBalance(buyer1.address);
      expect(finalBalance).to.equal(initialBalance + ethers.parseEther("0.1") - gasUsed);

      const ticket = await ticketChain.tickets(0);
      expect(ticket.isRefunded).to.be.true;

      const myEvent = await ticketChain.events(0);
      expect(myEvent.ticketsSold).to.equal(0);
    });

    it("Harus gagal refund setelah batas refund (refundDeadline) terlewati", async function () {
      // Lompat waktu 1801 detik (30 menit lebih)
      await ethers.provider.send("evm_increaseTime", [1801]);
      await ethers.provider.send("evm_mine");

      await expect(
        ticketChain.connect(buyer1).refundTicket(0)
      ).to.be.revertedWith("Batas waktu refund sudah habis");
    });

    it("Harus memungkinkan refund penuh jika acara dibatalkan EO walau batas refund lewat", async function () {
      // Lompat waktu melewati batas refund
      await ethers.provider.send("evm_increaseTime", [2000]);
      await ethers.provider.send("evm_mine");

      // Batalkan acara oleh EO
      await ticketChain.connect(organizer).cancelEvent(0);

      // Refund harus sukses sekarang
      const initialBalance = await ethers.provider.getBalance(buyer1.address);
      const tx = await ticketChain.connect(buyer1).refundTicket(0);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;

      const finalBalance = await ethers.provider.getBalance(buyer1.address);
      expect(finalBalance).to.equal(initialBalance + ethers.parseEther("0.1") - gasUsed);
    });
  });

  describe("Penarikan Dana (Withdrawal)", function () {
    beforeEach(async function () {
      await ticketChain.connect(organizer).createEvent(
        "Konser Megah",
        "Pop",
        0,
        ethers.parseEther("1.0"),
        5,
        3600, // 1 jam
        1800
      );
      await ticketChain.connect(buyer1).buyTicket(0, { value: ethers.parseEther("1.0") });
    });

    it("Harus menolak penarikan sebelum acara terlaksana", async function () {
      await expect(
        ticketChain.connect(organizer).withdrawEventFunds(0)
      ).to.be.revertedWith("Acara belum terlaksana");
    });

    it("Harus menyetujui penarikan setelah acara dimulai/terlaksana", async function () {
      // Lompat waktu melewati 1 jam
      await ethers.provider.send("evm_increaseTime", [3601]);
      await ethers.provider.send("evm_mine");

      const initialEOBalance = await ethers.provider.getBalance(organizer.address);
      
      const tx = await ticketChain.connect(organizer).withdrawEventFunds(0);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;

      const finalEOBalance = await ethers.provider.getBalance(organizer.address);
      expect(finalEOBalance).to.equal(initialEOBalance + ethers.parseEther("1.0") - gasUsed);

      const myEvent = await ticketChain.events(0);
      expect(myEvent.withdrawn).to.be.true;
    });

    it("Harus menolak penarikan ganda", async function () {
      await ethers.provider.send("evm_increaseTime", [3601]);
      await ethers.provider.send("evm_mine");

      await ticketChain.connect(organizer).withdrawEventFunds(0);

      await expect(
        ticketChain.connect(organizer).withdrawEventFunds(0)
      ).to.be.revertedWith("Dana sudah ditarik sebelumnya");
    });

    it("Harus menolak penarikan jika acara dibatalkan", async function () {
      await ticketChain.connect(organizer).cancelEvent(0);

      await ethers.provider.send("evm_increaseTime", [3601]);
      await ethers.provider.send("evm_mine");

      await expect(
        ticketChain.connect(organizer).withdrawEventFunds(0)
      ).to.be.revertedWith("Acara dibatalkan, dana dialokasikan untuk refund");
    });
  });
});
