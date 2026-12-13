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
  ["BCA","014"],["BRI","002"],["BNI","009"],["Bank Mandiri","008"],
  ["BTN","200"],["BSI","451"],["CIMB Niaga","022"],["Danamon","011"],
  ["PermataBank","013"],["Maybank Indonesia","016"],["Bank Mega","426"],
  ["OCBC Indonesia","028"],["UOB Indonesia","023"],["Panin Bank","019"],
  ["Bank Jago","542"],["SeaBank","535"],["Bank Neo Commerce","490"],
  ["BTPN / SMBC Indonesia","213"],["Bank Muamalat","147"],["BCA Syariah","536"],
  ["Bank Mega Syariah","506"],["Bank DKI","111"],["Bank BJB","110"],
  ["Bank Jateng","113"],["Bank Jatim","114"],["Bank DIY","112"],
  ["Bank Jambi","115"],["Bank Aceh Syariah","116"],["Bank Sumut","117"],
  ["Bank Nagari","118"],["Bank Riau Kepri Syariah","119"],["Bank Sumsel Babel","120"],
  ["Bank Lampung","121"],["Bank Kalsel","122"],["Bank Kalbar","123"],
  ["Bank Kaltimtara","124"],["Bank Kalteng","125"],["Bank Sulselbar","126"],
  ["Bank SulutGo","127"],["Bank NTB Syariah","128"],["Bank NTT","130"],
  ["Bank Maluku Malut","131"],["Bank Papua","132"],["Bank Bengkulu","133"],
  ["Bank Sulteng","134"],["Bank Banten","137"],["Bank Ina Perdana","513"],
  ["Bank Artha Graha","037"],["Bank Mestika","151"],["Bank Sinarmas","153"],
  ["Bank Mayapada","097"],["Bank Woori Saudara","212"],["Bank J Trust","095"],
  ["Bank Shinhan Indonesia","152"],["HSBC Indonesia","HSBC"],["DBS Indonesia","046"],
  ["Citibank Indonesia","031"],["Standard Chartered","050"],["Bank ICBC Indonesia","164"],
  ["Bank QNB Indonesia","167"],["Bank Resona Perdania","047"],["Bank Mizuho Indonesia","048"],
  ["Bank ANZ Indonesia","061"],["Bank CTBC Indonesia","949"],["Bank SBI Indonesia","498"],
  ["Bank Ganesha","161"],["Bank Sahabat Sampoerna","523"],["Bank Amar Indonesia","531"],
  ["Allo Bank","567"],["BNC / Neobank","490"],["Krom Bank","459"],
  ["Bank Raya Indonesia","494"],["Superbank","SUPERBANK"]
].map(([name, code]) => ({ name, code }));

const wallets = ["DANA","OVO","GoPay","ShopeePay","LinkAja"];

// Kamus penyama kode bank dari format angka ke format nama API.co.id
const apiCoIdBankMap = {
  "014": "bca",
  "002": "bri",
  "009": "bni",
  "008": "mandiri",
  "200": "btn",
  "451": "bsi",
  "022": "cimb",
  "011": "danamon",
  "013": "permata",
  "016": "maybank",
  "426": "mega",
  "028": "ocbc",
  "023": "uob",
  "019": "panin",
  "542": "jago",
  "535": "seabank",
  "490": "bnc",
  "213": "btpn",
  "147": "muamalat",
  "536": "bca_syariah",
  "111": "dki",
  "110": "bjb",
  "113": "jateng",
  "114": "jatim",
  "567": "allo",
  "459": "krom",
  "494": "raya",
  "SUPERBANK": "superbank"
};

app.get("/api/providers", (_req, res) => res.json({ banks, wallets }));

async function lookupBank({ bankCode, accountNumber, accountName }) {
  const apiKey = process.env.API_CO_ID_KEY;

  // 1. Jika API_CO_ID_KEY belum diisi di Vercel, jalankan Mode Simulasi agar website tetap bisa dites
  if (!apiKey) {
    const bankObj = banks.find((b) => b.code === bankCode);
    const bankLabel = bankObj ? bankObj.name : bankCode;
    return {
      status: "found",
      accountName: `CONTOH PEMILIK (${bankLabel} - ${accountNumber.slice(-4)})`,
      providerReference: "MODE-SIMULASI-GRATIS"
    };
  }

  // 2. Jika API_CO_ID_KEY sudah diisi di Vercel, langsung tembak ke server resmi API.co.id
  const mappedCode = apiCoIdBankMap[bankCode] || bankCode.toLowerCase();
  const nameQuery = accountName && accountName.trim() ? accountName.trim() : "PEMILIK REKENING";
const baseUrl = "https://" + "use.api.co.id" + "/validation/bank";
const url = `${baseUrl}?bank_code=${encodeURIComponent(mappedCode)}&account_number=${encodeURIComponent(accountNumber)}&account_name=${encodeURIComponent(nameQuery)}`;



  const response = await fetch(url, {
    method: "GET",
    headers: { "x-api-co-id": apiKey }
  });

  const data = await response.json();

  if (data && data.is_valid) {
    return {
      status: "found",
      accountName: data.account_name || nameQuery,
      providerReference: "API.CO.ID-VERIFIED"
    };
  }

  return {
    status: "not_found",
    message: data?.message || "Nomor rekening tidak ditemukan atau nama pemilik tidak sesuai."
  };
}

async function lookupWallet({ wallet, phoneNumber }) {
  const apiKey = process.env.API_CO_ID_KEY;

  if (!apiKey) {
    return {
      status: "found",
      accountName: `CONTOH AKUN ${wallet.toUpperCase()} (${phoneNumber.slice(-4)})`,
      providerReference: "MODE-SIMULASI-GRATIS"
    };
  }

  return {
    status: "not_configured",
    message: "Layanan API.co.id saat ini hanya mendukung pengecekan rekening Bank."
  };
}

app.post("/api/lookup", lookupLimiter, async (req, res) => {
  const { type, provider, accountNumber, accountName } = req.body || {};
  if (!["bank", "ewallet"].includes(type) || typeof provider !== "string" ||
      typeof accountNumber !== "string" || !/^[0-9]{5,25}$/.test(accountNumber)) {
    return res.status(400).json({ status: "invalid", message: "Periksa jenis layanan, penyedia, dan nomor. Masukkan angka saja (5–25 digit)." });
  }

  try {
    const result = type === "bank"
      ? await lookupBank({ bankCode: provider, accountNumber, accountName })
      : await lookupWallet({ wallet: provider, phoneNumber: accountNumber });

    if (result.status === "found") {
      return res.json(result);
    }

    if (result.status === "not_found") {
      return res.status(404).json(result);
    }

    return res.status(503).json({
      status: "not_configured",
      message: result.message
    });
  } catch (_error) {
    return res.status(502).json({ status: "provider_error", message: "Penyedia validasi sedang tidak dapat dihubungi. Silakan coba lagi." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`CEK REKENING ONLINE berjalan di http://localhost:${port}`));
