const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const ProjectRequest = sequelize.define(
  "ProjectRequest",
  {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },

    projectId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: "proj_reg",
        key: "id",
      },
      onDelete: "CASCADE",
    },

    senderId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    receiverId: {
      type: DataTypes.UUID,
      allowNull: true, // nullable for external users
    },

    // 🔹 email for external invites
    email: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isEmail: true,
      },
    },

    // 🔹 request type
    type: {
      type: DataTypes.ENUM("JOIN", "INVITE"),
      allowNull: false,
    },

    // 🔹 ROLE (dynamic, not enum)
    role: {
      type: DataTypes.STRING,
      allowNull: false,
      // examples: "Frontend Developer", "AI Mentor"
    },

    // 🔹 category (broad grouping, still flexible)
    category: {
      type: DataTypes.STRING,
      allowNull: false,
      // examples: "TEAM", "MENTOR", "ADVISOR", "FREELANCER"
      // future-safe → can add anything
    },

    // 🔹 internal vs external
    isExternal: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },

    // 🔹 magic link support
    magicToken: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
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

    indexes: [
      {
        unique: false,
        fields: ["projectId", "receiverId", "status"],
      },
      {
        fields: ["magicToken"],
      },
    ],
  }
);

module.exports = ProjectRequest;