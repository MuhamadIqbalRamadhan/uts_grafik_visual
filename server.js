const express = require("express");
const cors = require("cors");
const xlsx = require("xlsx");
const path = require("path");
const fs = require("fs");

const app = express();
app.use(cors());
app.use(express.static("public"));

const filePath = path.join(__dirname, "data_mcsp.xlsx");

function loadExcel() {
  try {
    if (!fs.existsSync(filePath)) {
      console.error("File Excel tidak ditemukan:", filePath);
      return [];
    }
    const workbook = xlsx.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const json = xlsx.utils.sheet_to_json(sheet, { defval: null });
    console.log("Sheet dibaca:", sheetName, "baris:", json.length);
    if (json.length > 0) console.log("Contoh baris:", json[0]);
    return json;
  } catch (err) {
    console.error("Gagal membaca Excel:", err);
    return [];
  }
}

// API: data mentah
app.get("/api/data", (req, res) => {
  const data = loadExcel();
  res.json(data);
});

// Optional: provide simplified/normalized data (keys: kode,nama,indikator,sub,nilai,tahun)
app.get("/api/data-normalized", (req, res) => {
  const raw = loadExcel();
  if (!raw || raw.length === 0) return res.json([]);
  const first = raw[0];
  // find keys robustly (case-insensitive / trim)
  const keys = Object.keys(first);
  function findKey(nameFragments) {
    const lower = nameFragments.map(s => s.toLowerCase());
    return keys.find(k => {
      const kk = k.toLowerCase().replace(/\s+/g,' ');
      return lower.some(fr => kk.includes(fr));
    });
  }
  const kKode = findKey(["kode provinsi","kode prov","kode"]);
  const kNama = findKey(["nama provinsi","nama prov","nama"]);
  const kInd = findKey(["indikator"]);
  const kSub = findKey(["sub indikator","sub"]);
  const kNilai = findKey(["nilai","poin"]);
  const kTahun = findKey(["tahun","year"]);

  const normalized = raw.map(r => ({
    kode: r[kKode] ?? r[kKode] === 0 ? r[kKode] : null,
    nama: r[kNama] ?? null,
    indikator: r[kInd] ?? null,
    sub: r[kSub] ?? null,
    nilai: (r[kNilai] === null || r[kNilai] === undefined) ? null : Number(r[kNilai]),
    tahun: r[kTahun] === null || r[kTahun] === undefined ? null : String(r[kTahun])
  }));
  res.json(normalized);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
