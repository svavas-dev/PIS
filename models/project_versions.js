const sequelize = require('../../PIS/config/db');
const DataTypes = require('sequelize');

const ProjectVersion = sequelize.define('ProjectVersion', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },

  charterId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },

  versionNumber: {
    type: DataTypes.INTEGER,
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

  stakeholders: {
    type: DataTypes.JSON, // structured array if needed
  },

  sponsor: {
    type: DataTypes.STRING,
  },

  approvalDate: {
    type: DataTypes.DATE,
  },

  risksAndChallenges: {
    type: DataTypes.TEXT,
  },

  // ===== SYSTEM / INTELLIGENCE =====
  smartScore: {
    type: DataTypes.INTEGER,
  },

  validationStatus: {
    type: DataTypes.ENUM(
      'DRAFT',
      'SUBMITTED',
      'ACCEPTED',
      'NEEDS_REVISION',
      'REJECTED'
    ),
    defaultValue: 'DRAFT',
  },

  systemRemarks: {
    type: DataTypes.JSON,
  },

}, {
  tableName: 'project_versions',
  timestamps: true,
});

module.exports = ProjectVersion;
