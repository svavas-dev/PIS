const sequelize = require('../config/db');
const DataTypes = require('sequelize');

const NicCode = sequelize.define('NicCode', {

    code: {
        type: DataTypes.STRING(5),
        primaryKey: true,
    },

    section: {
        type: DataTypes.STRING(1),
        allowNull: false
    },

    division: {
        type: DataTypes.STRING(2),
        allowNull: false
    },

    group_code: {
        type: DataTypes.STRING(3),
        allowNull: false
    },

    name: {
        type: DataTypes.STRING,
        allowNull: false
    },

    description: {
        type: DataTypes.TEXT
    }

}, {
    tableName: 'nic_codes',
    timestamps: false
});

module.exports = NicCode;