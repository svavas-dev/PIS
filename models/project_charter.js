const sequelize = require('../../PIS/config/db');
const DataTypes = require('sequelize');

const ProjectCharter = sequelize.define('ProjectCharter', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },

  projectId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },

  activeVersionId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },

}, {
  tableName: 'project_charter',
  timestamps: true,
});

module.exports = ProjectCharter;



