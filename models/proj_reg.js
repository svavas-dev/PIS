const sequelize = require('../config/db');
const { DataTypes } = require('sequelize');



const ProjReg = sequelize.define('ProjReg', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4, 
        primaryKey: true,
    },

    ProjectLeaderId: {
        type: DataTypes.STRING,
        allowNull: false,
    },

    Teamname: {
        type: DataTypes.STRING,
        allowNull: false,
    },

    // Add chat_workspace_id column definition to Project model:
chat_workspace_id: {
  type: DataTypes.STRING(36),
  allowNull: true,
  defaultValue: null
},


    projectTitle: {
        type: DataTypes.STRING,
        allowNull: false,
    },

    nicCode: {
        type: DataTypes.STRING(5),
        allowNull: false,
        references: {
            model: 'nic_codes',
            key: 'code'
        }
    },

projectPhase: {
    type: DataTypes.ENUM(
     'Problem Identification & Validation',
        'Ideation & Concept Validation',
        'PoC',
        'Prototype',
        'Pilot',
        'Deployment'
    ),
    allowNull: false,
    defaultValue: 'Problem Identification & Validation'
}

}, {
    tableName: 'proj_reg',
    timestamps: true,
});

module.exports = 
    ProjReg;