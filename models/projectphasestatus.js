const sequelize = require("../config/db");
const { DataTypes } = require("sequelize");

const ProjectPhaseStatus = sequelize.define(
  "ProjectPhaseStatus",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    projectId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: "proj_reg",
        key: "id",
      },
    },

    phase: {
      type: DataTypes.ENUM(
        "INITIATION",
        "PLANNING",
        "EARLY_EXECUTION",
        "ACTIVE_DEVELOPMENT",
        "MONITORING_CONTROL"
      ),
      allowNull: false,
    },

    status: {
      type: DataTypes.ENUM(
        "NOT_STARTED",
        "IN_PROGRESS",
        "COMPLETED"
      ),
      allowNull: false,
      defaultValue: "NOT_STARTED",
    },

    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "project_phase_status",
    timestamps: true,
  }
);

module.exports = ProjectPhaseStatus;