const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Memulai deployment TicketChain...");

  const TicketChain = await hre.ethers.getContractFactory("TicketChain");
  const ticketChain = await TicketChain.deploy();

  await ticketChain.waitForDeployment();

  const contractAddress = await ticketChain.getAddress();
  console.log(`TicketChain berhasil dideploy ke: ${contractAddress}`);

  // Dapatkan ABI dari artifacts
  const artifactPath = path.join(__dirname, "../artifacts/contracts/TicketChain.sol/TicketChain.json");
  const contractArtifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

  // Buat folder konektor jika belum ada
  const connectorDir = path.join(__dirname, "../../konektor");
  if (!fs.existsSync(connectorDir)) {
    fs.mkdirSync(connectorDir, { recursive: true });
  }

  // Tulis contract-info.json ke folder konektor
  const infoPath = path.join(connectorDir, "contract-info.json");
  const infoData = {
    address: contractAddress,
    abi: contractArtifact.abi
  };

  fs.writeFileSync(infoPath, JSON.stringify(infoData, null, 2), "utf8");
  console.log(`Informasi kontrak berhasil disimpan ke ${infoPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
