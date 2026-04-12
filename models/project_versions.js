const sequelize = require('../config/db')
const DataTypes = require('sequelize');

const ProjectVersion = sequelize.define('ProjectVersion', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4,
  },

  charterId: {
    type: DataTypes.UUID,
    allowNull: false,
  },

  versionNumber: {
    type: DataTypes.INTEGER, // ⚠️ FIX: should NOT be UUID
    allowNull: false,
  },

  createdBy: {
    type: DataTypes.STRING,
    allowNull: false,
  },

  // ===== CHARTER CONTENT =====

  projectAim: {
    type: DataTypes.TEXT,
    allowNull: false,
  },

  mission: {
    type: DataTypes.TEXT,
  },

  vision: {
    type: DataTypes.TEXT,
  },

  problemIdentified: {
    type: DataTypes.TEXT,
  },

  rolesAndResponsibilities: {
    type: DataTypes.JSON, // structured roles better than TEXT
  },

  projectstart: {
    type: DataTypes.DATE,
  },

  projectend: {
    type: DataTypes.DATE,
  },

  risksAndAssumptions: {
    type: DataTypes.TEXT,
  },

  validationStatus: {
    type: DataTypes.ENUM(
      'DRAFT',
      'SUBMITTED',
      'ACCEPTED',
      'ARCHIVED',
      'REJECTED'
    ),
    defaultValue: 'DRAFT',
  },

}, {
  tableName: 'project_versions',
  timestamps: true,
});

module.exports = ProjectVersion;