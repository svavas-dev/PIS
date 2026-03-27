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

  // 🔹 Permission role (authority)
  projectRole: {
    type: DataTypes.ENUM("LEADER", "MEMBER"),
    allowNull: false,
    defaultValue: "MEMBER"
  },

  // 🔹 Functional role (dynamic)
  role: {
    type: DataTypes.STRING,
    allowNull: false,
    // examples:
    // "Frontend Developer"
    // "AI Engineer"
    // "Mentor"
  },

  // 🔹 Category (optional but useful)
  category: {
    type: DataTypes.STRING,
    allowNull: false,
    // "TEAM", "MENTOR", "ADVISOR", etc.
  },

  joinedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
});

module.exports = ProjectTeam;