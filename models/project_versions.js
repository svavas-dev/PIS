const sequelize = require('../../PIS/config/db');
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
    type: DataTypes.UUID,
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

 projectstart: {
type: DataTypes.DATE,

 },
 projectend: {
type: DataTypes.DATE,

 },

  risksAndChallenges: {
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
