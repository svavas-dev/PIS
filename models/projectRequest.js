const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const ProjectRequest = sequelize.define(
  "ProjectRequest",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    projectId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "proj_reg",      // ProjReg table name
        key: "id",
      },
      onDelete: "CASCADE",
    },

    senderId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    
    },

    receiverId: {
      type: DataTypes.INTEGER,
      allowNull: false,
     
    },

    type: {
      type: DataTypes.ENUM("JOIN", "INVITE"),
      allowNull: false,
    },

    status: {
      type: DataTypes.ENUM("PENDING", "ACCEPTED", "REJECTED"),
      allowNull: false,
      defaultValue: "PENDING",
    },

    message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "project_requests",
    timestamps: true,
  }
);

module.exports = ProjectRequest;
