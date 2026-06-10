const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const ProjectCharterReviewComment = sequelize.define(
  "project_charter_review_comment",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    reviewId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },

    isSystemMessage: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },

    editedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "project_charter_review_comments",
    timestamps: true,
  }
);

module.exports = ProjectCharterReviewComment;