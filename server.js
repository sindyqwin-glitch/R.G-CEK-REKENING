import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || true }));
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));

const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Terlalu banyak permintaan. Coba lagi beberapa saat." }
});

const banks = [
  ["BCA","bca"],["BRI","bri"],["BNI","bni"],["Bank Mandiri","mandiri"],
  ["BTN","btn"],["BSI (Bank Syariah Indonesia)","bsm"],["CIMB Niaga","cimb"],["Danamon","danamon"],
  ["PermataBank","permata"],["Maybank Indonesia","bii"],["Bank Mega","mega"],
  ["OCBC Indonesia","ocbc"],["UOB Indonesia / TMRW","uob"],["Panin Bank","panin"],
  ["Bank Jago","artos"],["SeaBank","kesejahteraan_ekonomi"],["Bank Neo Commerce","yudha_bakti"],
  ["BTPN / SMBC Indonesia","tabungan_pensiunan_nasional"],["Bank Muamalat","muamalat"],["BCA Syariah","bca_syr"],
  ["Bank Mega Syariah","mega_syr"],["Blu / BCA Digital","royal"],["LINE Bank / KEB Hana","hana"],
  ["Nobu Bank","nationalnobu"],["Bank Saqu","saqu"],["Bank DKI","dki"],["Bank BJB","bjb"],
  ["Bank Jateng","jawa_tengah"],["Bank Jatim","jawa_timur"],["Bank DIY","daerah_istimewa"],
  ["Bank Jambi","jambi"],["Bank Aceh Syariah","aceh"],["Bank Sumut","sumut"],
  ["Bank Nagari","sumatera_barat"],["Bank Riau Kepri","riau_dan_kepri"],["Bank Sumsel Babel","sumsel_dan_babel"],
  ["Bank Lampung","lampung"],["Bank Kalsel","kalimantan_selatan"],["Bank Kalbar","kalimantan_barat"],
  ["Bank Kaltimtara","kalimantan_timur"],["Bank Kalteng","kalimantan_tengah"],["Bank Sulselbar","sulselbar"],
  ["Bank SulutGo","sulut"],["Bank NTB Syariah","nusa_tenggara_barat"],["Bank NTT","nusa_tenggara_timur"],
  ["Bank Maluku","maluku"],["Bank Papua","papua"],["Bank Bengkulu","bengkulu"],
  ["Bank Sulteng","sulawesi"],["Bank Banten","banten"],["BPD Bali","bali"],["Bank Ina Perdana","ina_perdana"],
  ["Bank Artha Graha","artha"],["Bank Mestika","mestika_dharma"],["Bank Sinarmas","sinarmas"],
  ["Bank Mayapada","mayapada"],["Bank Woori Saudara","woori"],["Bank J Trust","mutiara"],
  ["Bank Shinhan Indonesia","shinhan"],["HSBC Indonesia","hsbc"],["DBS Indonesia","dbs"],
  ["Citibank Indonesia","citibank"],["Standard Chartered","standard_chartered"],["Bank ICBC Indonesia","icbc"],
  ["Bank QNB Indonesia","qnb_kesawan"],["Bank Resona Perdania","resona_perdania"],["Bank Mizuho Indonesia","mizuho"],
  ["Bank ANZ Indonesia","anz"],["Bank CTBC Indonesia","chinatrust"],["Bank SBI Indonesia","sbi_indonesia"],
  ["Bank Ganesha","ganesha"],["Bank Sahabat Sampoerna","sahabat_sampoerna"],["Bank Amar Indonesia","amar"],
  ["Allo Bank","harda"],["Krom Bank","krom"],["Bank Raya Indonesia","agroniaga"],["Superbank","super_bank"]
].map(([name, code]) => ({ name, code }));

const wallets = ["DANA","OVO","GoPay","ShopeePay","LinkAja"];
const walletCodes = { DANA: "dana", OVO: "ovo", GoPay: "gopay", ShopeePay: "shopeepay", LinkAja: "linkaja" };
const bankCodes = new Set(banks.map(b => b.code));

app.get("/api/providers", (_req, res) => res.json({ banks, wallets }));

const PROVIDER = (process.env.ACCOUNT_LOOKUP_PROVIDER || "flip").toLowerCase();
const FLIP_BASE_URL = (process.env.FLIP_BASE_URL || "https://api-sandbox.flip.id/api").replace(/\/+$/, "");
const REYBONG_BASE_URL = process.env.REYBONG_BASE_URL || "https://games.reybong.com/api_bank_ewallet.php";
const TIMEOUT_MS = 15000;

const result = (httpStatus, status, message, extra = {}) => ({ httpStatus, status, message, ...extra });
const notConfigured = (envName) => result(503, "not_configured", `API belum diaktifkan. Isi ${envName} di file .env.`);
const authError = () => result(502, "provider_auth_error", "Kunci API ditolak oleh penyedia. Periksa konfigurasi API key.");
const rateLimited = () => result(429, "rate_limited", "Kuota pemeriksaan sedang habis. Coba lagi beberapa saat.");
const found = (accountName) => result(200, "found", undefined, { accountName });

const flipStatusMessages = {
  INVALID_ACCOUNT_NUMBER: "Nomor rekening tidak valid atau tidak ditemukan di bank tersebut.",
  CLOSED: "Rekening ini dilaporkan sudah ditutup oleh bank.",
  BLACK_LISTED: "Rekening ini masuk daftar blokir penyedia.",
  SUSPECTED_ACCOUNT: "Rekening ini ditandai mencurigakan oleh penyedia. Berhati-hatilah.",
  TOP_UP_LIMIT_EXCEEDED: "Akun e-wallet ini sudah mencapai batas top-up.",
  FAILED: "Bank tujuan sedang tidak dapat dihubungi. Silakan coba lagi nanti.",
  PENDING: "Pemeriksaan masih diproses. Silakan coba lagi beberapa saat."
};

async function flipInquiry(code, accountNumber) {
  const secretKey = process.env.FLIP_SECRET_KEY; // API key Flip diisi di file .env baris FLIP_SECRET_KEY=
  if (!secretKey) return notConfigured("FLIP_SECRET_KEY");

  const response = await fetch(`${FLIP_BASE_URL}/v2/disbursement/bank-account-inquiry`, {
    method: "POST",
    headers: {
      "Authorization": "Basic " + Buffer.from(`${secretKey}:`).toString("base64"),
      "Content-Type": "application/json",
      "Accept": "application/json; charset=UTF-8"
    },
    body: JSON.stringify({ account_number: accountNumber, bank_code: code }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });

  if (response.status === 401) return authError();
  if (response.status === 429) return rateLimited();
  if (response.status === 422) return result(400, "invalid", "Data ditolak penyedia. Periksa bank dan nomor rekening.");
  if (!response.ok) throw new Error(`Flip HTTP ${response.status}`);

  const data = await response.json();
  if (data.status === "SUCCESS" && data.account_holder) return found(data.account_holder);
  return result(200, "not_found", flipStatusMessages[data.status] || "Rekening tidak dapat diverifikasi.");
}

async function reybongInquiry(params) {
  const apiKey = process.env.REYBONG_API_KEY; // API key reybong diisi di file .env baris REYBONG_API_KEY=
  if (!apiKey) return notConfigured("REYBONG_API_KEY");

  const url = new URL(REYBONG_BASE_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const response = await fetch(url, {
    headers: { "X-API-Key": apiKey, "Accept": "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });

  if (response.status === 401 || response.status === 403) return authError();
  if (response.status === 429) return rateLimited();

  const data = await response.json().catch(() => null);
  if (!data) throw new Error(`Reybong HTTP ${response.status}`);

  const name = String(data.data?.nama ?? data.data?.account_name ?? "").trim();
  if (data.success === true && name) return found(name);

  console.error("Reybong gagal:", JSON.stringify({
    http: response.status, success: data.success, message: data.message, error: data.error,
    bank_code: data.bank_code, remaining_today: data.quota?.remaining_today
  }));
  const message = [data.message, data.error].find(m => typeof m === "string");
  return result(200, "not_found", message || "Rekening tidak ditemukan atau tidak dapat diverifikasi.");
}

function inquiry(type, code, number) {
  if (PROVIDER === "reybong") {
    return reybongInquiry(type === "bank" ? { bank: code, rekening: number } : { ewallet: code, no: number });
  }
  return flipInquiry(code, number);
}

app.post("/api/lookup", lookupLimiter, async (req, res) => {
  const { type, provider, accountNumber } = req.body || {};
  if (!["bank", "ewallet"].includes(type) || typeof provider !== "string" ||
      typeof accountNumber !== "string" || !/^[0-9]{5,25}$/.test(accountNumber)) {
    return res.status(400).json({ status: "invalid", message: "Periksa jenis layanan, penyedia, dan nomor. Masukkan angka saja (5–25 digit)." });
  }

  const code = type === "bank" ? (bankCodes.has(provider) ? provider : null) : walletCodes[provider];
  if (!code) {
    return res.status(400).json({ status: "invalid", message: "Penyedia tidak dikenal. Pilih dari daftar." });
  }

  try {
    const { httpStatus, ...body } = await inquiry(type, code, accountNumber);
    return res.status(httpStatus).json(body);
  } catch (error) {
    console.error("Lookup gagal:", error.message);
    return res.status(502).json({ status: "provider_error", message: "Penyedia validasi sedang tidak dapat dihubungi. Silakan coba lagi." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`CEK REKENING ONLINE berjalan di http://localhost:${port} (penyedia: ${PROVIDER})`));
