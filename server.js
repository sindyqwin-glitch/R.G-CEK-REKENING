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
  ["Bank Shinhan Indonesia","152"],["HSBC Indonesia"," HSBC"],["DBS Indonesia","046"],
  ["Citibank Indonesia","031"],["Standard Chartered","050"],["Bank ICBC Indonesia","164"],
  ["Bank QNB Indonesia","167"],["Bank Resona Perdania","047"],["Bank Mizuho Indonesia","048"],
  ["Bank ANZ Indonesia","061"],["Bank CTBC Indonesia","949"],["Bank SBI Indonesia","498"],
  ["Bank Ganesha","161"],["Bank Sahabat Sampoerna","523"],["Bank Amar Indonesia","531"],
  ["Allo Bank","567"],["BNC / Neobank","490"],["Krom Bank","459"],
  ["Bank Raya Indonesia","494"],["Superbank","SUBERBANK"]
].map(([name, code]) => ({ name, code }));

const wallets = ["DANA","OVO","GoPay","ShopeePay","LinkAja"];

app.get("/api/providers", (_req, res) => res.json({ banks, wallets }));

async function lookupBank({ bankCode, accountNumber }) {
  // Integrasi produksi harus mengikuti dokumentasi dan kontrak akun Flip.
  // Sandbox Flip hanya mengembalikan data rekening uji, bukan data bank sungguhan.
  if (!process.env.FLIP_SECRET_KEY) {
    return { configured: false, message: "API validasi bank belum diaktifkan. Hubungkan akun penyedia API resmi terlebih dahulu." };
  }
  // Sengaja tidak menebak format autentikasi/parameter provider.
  // Implementasikan setelah kredensial dan dokumentasi akun merchant tersedia.
  return { configured: false, message: "Kredensial ditemukan, tetapi adapter API belum dikonfigurasi. Jangan gunakan sebelum diuji di sandbox penyedia." };
}

async function lookupWallet({ wallet, phoneNumber }) {
  if (!process.env.EWALLET_API_URL || !process.env.EWALLET_API_KEY) {
    return { configured: false, message: "API validasi e-wallet belum diaktifkan. Layanan ini memerlukan aktivasi produk dari penyedia." };
  }
  // Endpoint dan skema harus diisi dari dokumentasi resmi akun merchant.
  return { configured: false, message: "Adapter e-wallet menunggu dokumentasi endpoint resmi dari penyedia." };
}

app.post("/api/lookup", lookupLimiter, async (req, res) => {
  const { type, provider, accountNumber } = req.body || {};
  if (!["bank", "ewallet"].includes(type) || typeof provider !== "string" ||
      typeof accountNumber !== "string" || !/^[0-9]{5,25}$/.test(accountNumber)) {
    return res.status(400).json({ status: "invalid", message: "Periksa jenis layanan, penyedia, dan nomor. Masukkan angka saja (5–25 digit)." });
  }

  try {
    const result = type === "bank"
      ? await lookupBank({ bankCode: provider, accountNumber })
      : await lookupWallet({ wallet: provider, phoneNumber: accountNumber });

    if (!result.configured) {
      return res.status(503).json({
        status: "not_configured",
        message: result.message,
        note: "Belum ada pemeriksaan ke rekening asli. Tidak ada nama pemilik yang dibuat atau ditebak."
      });
    }

    // Setelah adapter provider resmi ditambahkan, normalisasikan responsnya
    // ke format { status: "found", accountName: "...", providerReference: "..." }.
    return res.status(501).json({ status: "adapter_pending", message: "Adapter penyedia belum selesai." });
  } catch (_error) {
    return res.status(502).json({ status: "provider_error", message: "Penyedia validasi sedang tidak dapat dihubungi. Silakan coba lagi." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`CEK REKENING ONLINE berjalan di http://localhost:${port}`));
