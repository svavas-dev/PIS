const ProjReg = require("./proj_reg");
const ProjectTeam = require("./project_team");
const ProjectCharter = require("./project_charter");
const ProjectVersion = require("./project_versions");
const CSF = require("./csfs");

/* ============================
   PROJECT ↔ TEAM ASSOCIATION
============================ */

ProjReg.hasMany(ProjectTeam, {
  foreignKey: "projectId",
  as: "teamMembers",
});

ProjectTeam.belongsTo(ProjReg, {
  foreignKey: "projectId",
  as: "project",
});

/* ============================
   PROJECT ↔ CHARTER
============================ */

ProjReg.hasOne(ProjectCharter, {
  foreignKey: "projectId",
  as: "charter",
  onDelete: "CASCADE",
});

ProjectCharter.belongsTo(ProjReg, {
  foreignKey: "projectId",
  as: "project",
});

/* ============================
   CHARTER ↔ VERSIONS
============================ */

ProjectCharter.hasMany(ProjectVersion, {
  foreignKey: "charterId",
  as: "versions",
  onDelete: "CASCADE",
});

ProjectVersion.belongsTo(ProjectCharter, {
  foreignKey: "charterId",
  as: "charter",
});

/* ============================
   VERSION ↔ CSFs
============================ */

ProjectVersion.hasMany(CSF, {
  foreignKey: "charterVersionId",
  as: "csfs",
  onDelete: "CASCADE",
});

CSF.belongsTo(ProjectVersion, {
  foreignKey: "charterVersionId",
  as: "version",
});

/* ============================
   EXPORT MODELS
============================ */

module.exports = {
  ProjReg,
  ProjectTeam,
  ProjectCharter,
  ProjectVersion,
  CSF,
};
