// models/department.js
const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const Department = sequelize.define("Department", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },

  projectId: {
    type: DataTypes.UUID,
    allowNull: false,
  },

  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },

  description: {
    type: DataTypes.TEXT,
    allowNull: false,
  },

}, {
  tableName: "departments",
  timestamps: true,
});

module.exports = Department;
