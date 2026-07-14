const sequelize = require("../config/db");
const DataTypes = require("sequelize");

const CSF = sequelize.define(
  "CSF",
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },

    charterVersionId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    objective: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    weight: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },

    projectedTRL: {
      type: DataTypes.INTEGER,
    },

    startDate: {
      type: DataTypes.DATE,
    },

    endDate: {
      type: DataTypes.DATE,
    },

    projectedBudget: {
      type: DataTypes.FLOAT,
    },
  },
  {
    tableName: "csfs",
    timestamps: true,
  }
);

module.exports = CSF;