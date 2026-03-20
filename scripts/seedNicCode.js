require("dotenv").config();

const fs = require("fs");
const csv = require("csv-parser");
const { NicCode } = require("../models");

const results = [];
const BATCH_SIZE = 500;

async function insertBatches(data) {
  for (let i = 0; i < data.length; i += BATCH_SIZE) {
    const batch = data.slice(i, i + BATCH_SIZE);

    await NicCode.bulkCreate(batch, {
      ignoreDuplicates: true,
    });

    console.log(`Inserted batch ${i / BATCH_SIZE + 1}`);
  }
}

fs.createReadStream("./data/nic_2008.csv")
  .pipe(csv())   // comma-separated CSV with headers
  .on("data", (row) => {
    try {

      const code = String(row["Sub Class"] || "").trim();

      // only valid 5-digit NIC codes
      if (!/^\d{5}$/.test(code)) return;

      results.push({
        code: code,
        section: String(row["Section"] || "").trim(),
        division: String(row["Division"] || "").padStart(2, "0"),
        group_code: String(row["Group"] || "").padStart(3, "0"),
        name: String(row["Description"] || "").trim(),
        description: String(row["Description"] || "").trim(),
      });

    } catch (err) {
      console.error("Row error:", err);
    }
  })
  .on("end", async () => {
    try {
      console.log("Rows parsed:", results.length);

      if (results.length === 0) {
        console.log("⚠️ No valid NIC rows found. Check CSV format.");
        process.exit();
      }

      await insertBatches(results);

      console.log("✅ NIC dataset inserted successfully");
      process.exit();

    } catch (err) {
      console.error("Insert failed:", err);
      process.exit(1);
    }
  })
  .on("error", (err) => {
    console.error("File read error:", err);
  });