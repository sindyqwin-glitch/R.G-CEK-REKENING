const providerSelect = document.querySelector("#provider");
const accountInput = document.querySelector("#account");
const accountNameInput = document.querySelector("#accountName");
const nameField = document.querySelector("#name-field");
const submitButton = document.querySelector("#submit");
const resultBox = document.querySelector("#result");
const hint = document.querySelector("#hint");

let currentType = "bank";
let providerData = { banks: [], wallets: [] };

function showResult(kind, title, message, note = "") {
  resultBox.className = `result ${kind}`;
  resultBox.replaceChildren();
  const strong = document.createElement("strong");
  strong.textContent = title;
  const p = document.createElement("p");
  p.textContent = message;
  resultBox.append(strong, p);
  if (note) {
    const small = document.createElement("p");
    small.textContent = note;
    resultBox.append(small);
  }
}

function populateProviders() {
  const items = currentType === "bank"
    ? providerData.banks
    : providerData.wallets.map((name) => ({ name, code: name }));
  providerSelect.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Pilih penyedia";
  providerSelect.append(placeholder);
  for (const item of items) {
    const option = document.createElement("option");
    option.value = item.code;
    option.textContent = item.name;
    providerSelect.append(option);
  }
  document.querySelectorAll(".tab").forEach((btn) => btn.classList.toggle("active", btn.dataset.type === currentType));
  document.querySelector('label[for="provider"]').textContent = currentType === "bank" ? "Nama bank" : "Nama e-wallet";
  document.querySelector('label[for="account"]').textContent = currentType === "bank" ? "Nomor rekening" : "Nomor HP akun e-wallet";
  accountInput.placeholder = currentType === "bank" ? "Masukkan nomor rekening" : "Contoh: 08xxxxxxxxxx";
  hint.textContent = "Masukkan angka saja, tanpa spasi atau tanda baca.";
  if (nameField) {
    nameField.style.display = currentType === "bank" ? "block" : "none";
  }
}

document.querySelectorAll(".tab").forEach((btn) => btn.addEventListener("click", () => {
  currentType = btn.dataset.type;
  populateProviders();
  showResult("info", "Jenis layanan diubah", "Silakan pilih penyedia dan masukkan nomor.");
}));

accountInput.addEventListener("input", () => {
  accountInput.value = accountInput.value.replace(/\D/g, "");
});

submitButton.addEventListener("click", async () => {
  const provider = providerSelect.value;
  const accountNumber = accountInput.value.trim();
  const accountName = accountNameInput ? accountNameInput.value.trim() : "";

  if (!provider) return showResult("warning", "Pilih penyedia terlebih dahulu", "Pilih bank atau e-wallet dari daftar.");
  if (!/^[0-9]{5,25}$/.test(accountNumber)) return showResult("warning", "Nomor belum valid", "Masukkan 5 sampai 25 digit angka. Untuk e-wallet, gunakan nomor HP akun.");
  if (currentType === "bank" && !accountName) return showResult("warning", "Nama pemilik belum diisi", "Masukkan nama pemilik rekening yang ingin dicocokkan.");

  submitButton.disabled = true;
  submitButton.textContent = "MEMERIKSA...";
  showResult("info", "Menghubungi layanan validasi", "Permintaan sedang diproses.");

  try {
    const response = await fetch("/api/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: currentType, provider, accountNumber, accountName })
    });
    const data = await response.json();
    if (response.ok) showResult("success", "Nama pemilik ditemukan", data.accountName);
    else if (data.status === "not_configured" || data.status === "adapter_pending") showResult("warning", "API belum terhubung", data.message, data.note || "");
    else showResult("error", "Pemeriksaan belum berhasil", data.message || "Terjadi kendala.");
  } catch {
    showResult("error", "Koneksi bermasalah", "Tidak dapat menghubungi server. Pastikan server website sedang berjalan.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "CEK SEKARANG";
  }
});

async function init() {
  document.querySelector("#year").textContent = new Date().getFullYear();
  try {
    const response = await fetch("/api/providers");
    providerData = await response.json();
    populateProviders();
  } catch {
    showResult("error", "Gagal memuat daftar", "Periksa koneksi server lalu muat ulang halaman.");
  }
}

init();
