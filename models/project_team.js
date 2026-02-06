// models/project_member.js
const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const ProjectTeam = sequelize.define("project_team", {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  projectId: {
    type: DataTypes.UUID,
    allowNull: false
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false
  },
  role: {
    type: DataTypes.ENUM("TEAM_LEAD", "TEAM_MEMBER"),
    allowNull: false
  },
   joinedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
});

module.exports = ProjectTeam;
