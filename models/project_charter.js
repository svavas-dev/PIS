const sequelize = require('../../PIS/config/db');
const DataTypes = require('sequelize');

const ProjectCharter = sequelize.define('ProjectCharter', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
   defaultValue: DataTypes.UUIDV4,
  },

  projectId: {
    type: DataTypes.UUID,
    allowNull: false,
  },

  activeVersionId: {
    type: DataTypes.UUID,
    allowNull: true,
  },

}, {
  tableName: 'project_charter',
  timestamps: true,
});

module.exports = ProjectCharter;



