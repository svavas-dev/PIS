// models/department_members.js
const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const DepartmentMember = sequelize.define("DepartmentMember", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },

  departmentId: {
    type: DataTypes.UUID,
    allowNull: false,
  },

  projectTeamId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
role: {
    type: DataTypes.STRING,
    allowNull: false
}
}, {
  tableName: "department_members",
  timestamps: false,
});

module.exports = DepartmentMember;
