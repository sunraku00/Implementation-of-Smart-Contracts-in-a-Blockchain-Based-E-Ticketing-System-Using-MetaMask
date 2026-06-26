// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract TicketChain {
    enum EventType { CONCERT, SEMINAR }
    enum EventState { ACTIVE, CANCELLED }

    struct Event {
        uint256 id;
        address payable organizer;
        string title;
        string description;
        EventType eventType;
        uint256 price; // dalam Wei
        uint256 maxCapacity;
        uint256 ticketsSold;
        uint256 eventTime;       // Timestamp mulai acara
        uint256 refundDeadline;  // Batas akhir pembeli mengajukan refund mandiri
        EventState state;
        bool withdrawn;          // Apakah EO sudah menarik dana penjualan
    }

    struct Ticket {
        uint256 id;
        uint256 eventId;
        address owner;
        bool isUsed;
        bool isRefunded;
        uint256 purchaseTime;
    }

    uint256 public nextEventId;
    uint256 public nextTicketId;

    mapping(uint256 => Event) public events;
    mapping(uint256 => Ticket) public tickets;
    
    // mapping: userAddress => daftar ticketId
    mapping(address => uint256[]) private userTickets;
    
    // mapping: eventId => userAddress => sudah beli tiket? (enforce 1 tiket per dompet untuk mencegah calo)
    mapping(uint256 => mapping(address => bool)) public hasPurchased;
    
    // Escrow dana penjualan: eventId => jumlah dana terpendam
    mapping(uint256 => uint256) public eventSalesEscrow;

    event EventCreated(
        uint256 indexed eventId,
        address indexed organizer,
        string title,
        EventType eventType,
        uint256 price,
        uint256 maxCapacity,
        uint256 eventTime
    );
    event TicketBought(uint256 indexed ticketId, uint256 indexed eventId, address indexed buyer, uint256 price);
    event TicketCheckedIn(uint256 indexed ticketId, uint256 indexed eventId, address indexed buyer);
    event EventCancelled(uint256 indexed eventId);
    event TicketRefunded(uint256 indexed ticketId, uint256 indexed eventId, address indexed buyer, uint256 amount);
    event FundsWithdrawn(uint256 indexed eventId, address indexed organizer, uint256 amount);

    modifier onlyOrganizer(uint256 _eventId) {
        require(events[_eventId].organizer == msg.sender, "Bukan penyelenggara acara");
        _;
    }

    modifier eventExists(uint256 _eventId) {
        require(_eventId < nextEventId, "Acara tidak ditemukan");
        _;
    }

    modifier ticketExists(uint256 _ticketId) {
        require(_ticketId < nextTicketId, "Tiket tidak ditemukan");
        _;
    }

    // Mendaftarkan acara baru
    function createEvent(
        string memory _title,
        string memory _description,
        EventType _eventType,
        uint256 _price,
        uint256 _maxCapacity,
        uint256 _durationUntilEvent,          // Detik dari sekarang sampai acara mulai
        uint256 _durationUntilRefundDeadline  // Detik dari sekarang sampai batas refund
    ) external returns (uint256) {
        require(_maxCapacity > 0, "Kapasitas harus lebih besar dari 0");
        require(_durationUntilEvent > 0, "Waktu acara harus di masa depan");
        require(_durationUntilRefundDeadline <= _durationUntilEvent, "Batas refund tidak boleh melebihi waktu acara");

        uint256 eventId = nextEventId;
        nextEventId++;

        uint256 eventTime = block.timestamp + _durationUntilEvent;
        uint256 refundDeadline = block.timestamp + _durationUntilRefundDeadline;

        events[eventId] = Event({
            id: eventId,
            organizer: payable(msg.sender),
            title: _title,
            description: _description,
            eventType: _eventType,
            price: _price,
            maxCapacity: _maxCapacity,
            ticketsSold: 0,
            eventTime: eventTime,
            refundDeadline: refundDeadline,
            state: EventState.ACTIVE,
            withdrawn: false
        });

        emit EventCreated(eventId, msg.sender, _title, _eventType, _price, _maxCapacity, eventTime);
        return eventId;
    }

    // Membeli tiket konser/seminar (max 1 tiket per alamat dompet untuk anti-scalper)
    function buyTicket(uint256 _eventId) external payable eventExists(_eventId) returns (uint256) {
        Event storage myEvent = events[_eventId];
        require(myEvent.state == EventState.ACTIVE, "Acara sudah dibatalkan");
        require(block.timestamp < myEvent.eventTime, "Penjualan sudah ditutup (acara dimulai)");
        require(myEvent.ticketsSold < myEvent.maxCapacity, "Tiket sudah habis terjual");
        require(msg.value == myEvent.price, "Nominal ETH yang dikirim tidak sesuai");
        require(!hasPurchased[_eventId][msg.sender], "Anda sudah membeli tiket untuk acara ini");

        uint256 ticketId = nextTicketId;
        nextTicketId++;

        tickets[ticketId] = Ticket({
            id: ticketId,
            eventId: _eventId,
            owner: msg.sender,
            isUsed: false,
            isRefunded: false,
            purchaseTime: block.timestamp
        });

        userTickets[msg.sender].push(ticketId);
        hasPurchased[_eventId][msg.sender] = true;
        myEvent.ticketsSold++;
        eventSalesEscrow[_eventId] += msg.value;

        emit TicketBought(ticketId, _eventId, msg.sender, msg.value);
        return ticketId;
    }

    // Melakukan Check-in tiket di venue acara (dilakukan oleh EO)
    function checkInTicket(uint256 _ticketId) external ticketExists(_ticketId) {
        Ticket storage ticket = tickets[_ticketId];
        Event storage myEvent = events[ticket.eventId];

        require(myEvent.organizer == msg.sender, "Hanya penyelenggara acara yang bisa check-in");
        require(myEvent.state == EventState.ACTIVE, "Acara sudah dibatalkan");
        require(!ticket.isUsed, "Tiket sudah digunakan sebelumnya");
        require(!ticket.isRefunded, "Tiket sudah di-refund");

        ticket.isUsed = true;

        emit TicketCheckedIn(_ticketId, ticket.eventId, ticket.owner);
    }

    // Penyelenggara membatalkan acara (mengaktifkan refund massal 100%)
    function cancelEvent(uint256 _eventId) external eventExists(_eventId) onlyOrganizer(_eventId) {
        Event storage myEvent = events[_eventId];
        require(myEvent.state == EventState.ACTIVE, "Acara memang sudah dibatalkan");
        require(block.timestamp < myEvent.eventTime, "Tidak bisa membatalkan acara yang sudah terlaksana");

        myEvent.state = EventState.CANCELLED;

        emit EventCancelled(_eventId);
    }

    // Pembeli tiket meminta refund
    function refundTicket(uint256 _ticketId) external ticketExists(_ticketId) {
        Ticket storage ticket = tickets[_ticketId];
        require(ticket.owner == msg.sender, "Bukan pemilik tiket");
        require(!ticket.isUsed, "Tiket sudah digunakan");
        require(!ticket.isRefunded, "Tiket sudah di-refund");

        Event storage myEvent = events[ticket.eventId];
        
        // Pembeli bisa refund jika:
        // 1. Acara dibatalkan oleh EO, ATAU
        // 2. Acara masih aktif tapi belum melewati batas waktu refund (refundDeadline)
        bool canRefund = (myEvent.state == EventState.CANCELLED) || 
                         (myEvent.state == EventState.ACTIVE && block.timestamp < myEvent.refundDeadline);
        
        require(canRefund, "Batas waktu refund sudah habis");

        ticket.isRefunded = true;
        myEvent.ticketsSold--;
        
        uint256 refundAmount = myEvent.price;
        require(eventSalesEscrow[ticket.eventId] >= refundAmount, "Saldo escrow tidak mencukupi");
        eventSalesEscrow[ticket.eventId] -= refundAmount;

        // Reset status kepemilikan acara agar dompet ini bisa beli tiket lagi jika ia mau
        hasPurchased[ticket.eventId][msg.sender] = false;

        payable(msg.sender).transfer(refundAmount);

        emit TicketRefunded(_ticketId, ticket.eventId, msg.sender, refundAmount);
    }

    // Penyelenggara (EO) menarik dana hasil penjualan setelah acara terlaksana
    function withdrawEventFunds(uint256 _eventId) external eventExists(_eventId) onlyOrganizer(_eventId) {
        Event storage myEvent = events[_eventId];
        require(myEvent.state == EventState.ACTIVE, "Acara dibatalkan, dana dialokasikan untuk refund");
        require(block.timestamp >= myEvent.eventTime, "Acara belum terlaksana");
        require(!myEvent.withdrawn, "Dana sudah ditarik sebelumnya");

        uint256 amountToWithdraw = eventSalesEscrow[_eventId];
        require(amountToWithdraw > 0, "Tidak ada saldo penjualan untuk ditarik");

        myEvent.withdrawn = true;
        eventSalesEscrow[_eventId] = 0;

        myEvent.organizer.transfer(amountToWithdraw);

        emit FundsWithdrawn(_eventId, msg.sender, amountToWithdraw);
    }

    // Mengambil semua daftar acara
    function getEvents() external view returns (Event[] memory) {
        Event[] memory list = new Event[](nextEventId);
        for (uint256 i = 0; i < nextEventId; i++) {
            list[i] = events[i];
        }
        return list;
    }

    // Mengambil daftar tiket milik user tertentu
    function getUserTickets(address _user) external view returns (uint256[] memory) {
        return userTickets[_user];
    }

    // View detail tiket
    function getTicketDetails(uint256 _ticketId) external view ticketExists(_ticketId) returns (Ticket memory) {
        return tickets[_ticketId];
    }
}
