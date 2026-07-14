const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const Framework = sequelize.define(
  "Framework",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    code: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },

    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },

    category: {
      type: DataTypes.ENUM(
        "THEME_IDENTIFICATION",
        "MARKET_RESEARCH",
        "PROBLEM_EXPLORATION",
        "IDEATION",
        "VALIDATION"
      ),
      allowNull: false,
    },

    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    version: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "1.0.0",
    },

    schemaFile: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },

    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "frameworks",
    timestamps: true,
  }
);

module.exports = Framework;