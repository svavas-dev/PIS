const sequelize = require('../../PIS/config/db');
const Datatypes = require('sequelize');

const ProjReg = sequelize.define('ProjReg', {
    id: {
        type: Datatypes.UUID,
        defaultValue: Datatypes.UUIDV4,
        primaryKey: true,
    },
    ProjectLeaderId:{
        type: Datatypes.STRING,
        allowNull: false,
    },
    Teamname:{
        type: Datatypes.STRING,
        allowNull: false,
    },
    projectTitle: {
        type: Datatypes.STRING,
        allowNull: false,
    },
    projectCategory: {
        type: Datatypes.ENUM('Software', 'Hardware', 'IoT', 'Hardware+Iot', 'Software+Iot', 'Hardware+Software+Iot'),
        allowNull: true,
    },

}, {
    tableName: 'proj_reg',
    timestamps: true,
});
module.exports = ProjReg;


    

