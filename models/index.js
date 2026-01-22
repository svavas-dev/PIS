const ProjReg = require("./proj_reg");
const ProjectTeam = require("./project_team");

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

module.exports = {
  ProjReg,
  ProjectTeam,
};
