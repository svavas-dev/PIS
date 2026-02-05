const ProjReg = require("./proj_reg");
const ProjectTeam = require("./project_team");
const ProjectCharter = require("./project_charter");
const ProjectVersion = require("./project_versions");
const CSF = require("./csfs");
const document = require("./documents")
/* =====================================================
   PROJECT ↔ TEAM
===================================================== */

ProjReg.hasMany(ProjectTeam, {
  foreignKey: "projectId",
  as: "teamMembers",
  onDelete: "CASCADE",
});

ProjectTeam.belongsTo(ProjReg, {
  foreignKey: "projectId",
  as: "project",
});

/* =====================================================
   PROJECT ↔ CHARTER (1–1)
===================================================== */

ProjReg.hasOne(ProjectCharter, {
  foreignKey: "projectId",
  as: "charter",
  onDelete: "CASCADE",
});

ProjectCharter.belongsTo(ProjReg, {
  foreignKey: "projectId",
  as: "project",
});

/* =====================================================
   CHARTER ↔ VERSIONS (1–Many)
===================================================== */

ProjectCharter.hasMany(ProjectVersion, {
  foreignKey: "charterId",
  as: "versions",
  onDelete: "CASCADE",
});

ProjectVersion.belongsTo(ProjectCharter, {
  foreignKey: "charterId",
  as: "charter",
});

/* =====================================================
   VERSION ↔ CSFs (THIS IS WHERE BUG WAS)
===================================================== */

ProjectVersion.hasMany(CSF, {
  foreignKey: "charterVersionId",
  as: "csfs",
  onDelete: "CASCADE",
  hooks: true,                 // 🔥 REQUIRED FOR CASCADE
});

CSF.belongsTo(ProjectVersion, {
  foreignKey: "charterVersionId",
  as: "version",
});

/* =====================================================
   🔥 SUPER IMPORTANT (MISSING EARLIER)
   ENSURE FK EXISTS IN MODEL SYNC ORDER
===================================================== */

ProjectCharter.hasMany(CSF, {
  foreignKey: "charterVersionId",
  constraints: false, // prevents Sequelize from mis-resolving nested includes
});

/* =====================================================
   EXPORT
===================================================== */

module.exports = {
  ProjReg,
  ProjectTeam,
  ProjectCharter,
  ProjectVersion,
  CSF,
  document
};
