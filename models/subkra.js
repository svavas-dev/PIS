const sequelize = require("../config/db");
const DataTypes = require("sequelize");

const SubKRA = sequelize.define(
  "SubKRA",
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },

    kraId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    title: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    weight: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },

    displayOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
  },
  {
    tableName: "sub_kras",
    timestamps: true,
  }
);

module.exports = SubKRA;