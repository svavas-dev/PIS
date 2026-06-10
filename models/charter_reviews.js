const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const ProjectCharterReview = sequelize.define(
  "project_charter_review",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    charterVersionId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    reviewerId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    reviewerRole: {
      type: DataTypes.STRING,
      allowNull: false,
      // Industry Mentor
      // Functional Mentor
    },

    decision: {
      type: DataTypes.ENUM(
        "PENDING",
        "APPROVED",
        "FEEDBACK"
      ),
      defaultValue: "PENDING",
    },

    feedback: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    reviewedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  }
);

module.exports = ProjectCharterReview;