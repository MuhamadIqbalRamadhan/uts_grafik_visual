const express = require("express");
const xlsx = require("xlsx");
const path = require("path");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.static("public"));

// === LOAD EXCEL ===
const filePath = path.join(__dirname, "data_mcsp.xlsx");

function loadExcel() {
    try {
        const workbook = xlsx.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = xlsx.utils.sheet_to_json(sheet);

        console.log("Contoh baris pertama:", jsonData[0]); // debug
        return jsonData;
    } catch (error) {
        console.error("Gagal membaca file Excel:", error);
        return [];
    }
}

// === API ===
app.get("/api/data_mcsp", (req, res) => {
    const data = loadExcel();
    res.json(data);
});

// === RUN SERVER ===
app.listen(3000, () => {
    console.log("Server berjalan di http://localhost:3000");
    console.log("Excel yang dibaca:", filePath);
});
