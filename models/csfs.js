const sequelize = require('../../PIS/config/db');
const DataTypes = require('sequelize');

const CSF = sequelize.define('CSF', {
  id: {
    type: DataTypes.UUID,
    primaryKey: true,
    defaultValue: DataTypes.UUIDV4,
  },

  charterVersionId: {
    type: DataTypes.UUID,
    allowNull: false,
    defaultValue: DataTypes.UUIDV4,
  },

  objective: {
    type: DataTypes.TEXT,
    allowNull: false,
  },

  targetOutcome: {
    type: DataTypes.TEXT,
  },

  weight: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },

  projectedTRL: {
    type: DataTypes.INTEGER,
  },

startDate: {
type: DataTypes.DATE,

},
endDate: {
type: DataTypes.DATE,

},
  projectedBudget: {
    type: DataTypes.FLOAT,
  },

}, {
  tableName: 'csfs',
  timestamps: true,
});

module.exports = CSF;
