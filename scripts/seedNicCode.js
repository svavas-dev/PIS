require("dotenv").config();

const fs = require("fs");
const csv = require("csv-parser");
const { Sequelize, DataTypes } = require("sequelize");

const sequelize = new Sequelize("railway", "root", "hqyCNcLResARfXsLWTIGqYEJcXyhltDu", {
  host: "centerbeam.proxy.rlwy.net",
  port: 49982,
  dialect: "mysql",
  logging: false,
});

const NicCode = sequelize.define(
  "NicCode",
  {
    code: {
      type: DataTypes.STRING(5),
      primaryKey: true,
    },
    section: {
      type: DataTypes.STRING(1),
      allowNull: false,
    },
    division: {
      type: DataTypes.STRING(2),
      allowNull: false,
    },
    group_code: {
      type: DataTypes.STRING(3),
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "nic_codes",
    timestamps: false,
  }
);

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
  .pipe(csv())
  .on("data", (row) => {
    try {
      const code = String(row["Sub Class"] || "").trim();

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

      await sequelize.authenticate();
      console.log("✅ DB connected");

      await insertBatches(results);

      console.log("✅ NIC dataset inserted successfully");

      await sequelize.close();
      process.exit();
    } catch (err) {
      console.error("Insert failed:", err);
      process.exit(1);
    }
  })
  .on("error", (err) => {
    console.error("File read error:", err);
  });