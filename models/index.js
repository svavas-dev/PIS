const ProjReg = require("./proj_reg");
const ProjectTeam = require("./project_team");
const ProjectCharter = require("./project_charter");
const ProjectVersion = require("./project_versions");
const CSF = require("./csfs");
const KRA = require("./kra");
const SubKRA = require("./subkra");
const document = require("./documents");
const Department = require("./departments");
const DepartmentMember = require("./departmentmember");
const NicCode = require("./Nic_code");
const project_requests = require("./projectRequest");
const ProjectCharterReview = require("./charter_reviews");
const ProjectCharterReviewComment = require("./charter_review_comments");
const ProjectPhaseStatus = require("./projectphasestatus");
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
   VERSION ↔ CSFs
===================================================== */
ProjectVersion.hasMany(CSF, {
  foreignKey: "charterVersionId",
  as: "csfs",
  onDelete: "CASCADE",
  hooks: true,
});

CSF.belongsTo(ProjectVersion, {
  foreignKey: "charterVersionId",
  as: "version",
});

/* =====================================================
   CSF ↔ KRAs
===================================================== */

CSF.hasMany(KRA, {
  foreignKey: "csfId",
  as: "kras",
  onDelete: "CASCADE",
  hooks: true,
});

KRA.belongsTo(CSF, {
  foreignKey: "csfId",
  as: "csf",
});

/* =====================================================
   KRA ↔ SUB KRAs
===================================================== */

KRA.hasMany(SubKRA, {
  foreignKey: "kraId",
  as: "subKras",
  onDelete: "CASCADE",
  hooks: true,
});

SubKRA.belongsTo(KRA, {
  foreignKey: "kraId",
  as: "kra",
});
/* =====================================================
   FK ORDER FIX
===================================================== */
ProjectCharter.hasMany(CSF, {
  foreignKey: "charterVersionId",
  constraints: false,
});

/* =====================================================
   PROJECT ↔ DEPARTMENTS
===================================================== */
ProjReg.hasMany(Department, {
  foreignKey: "projectId",
  as: "departments",
  onDelete: "CASCADE",
});

Department.belongsTo(ProjReg, {
  foreignKey: "projectId",
  as: "project",
});

/* =====================================================
   DEPARTMENT ↔ DEPARTMENT MEMBERS (🔥 FIX FOR COUNT)
===================================================== */
Department.hasMany(DepartmentMember, {
  foreignKey: "departmentId",
  as: "deptMembers",   // used for COUNT query
  onDelete: "CASCADE",
});

DepartmentMember.belongsTo(Department, {
  foreignKey: "departmentId",
  as: "department",
});

/* =====================================================
   DEPARTMENT ↔ PROJECT TEAM (Many-to-Many)
===================================================== */
Department.belongsToMany(ProjectTeam, {
  through: DepartmentMember,
  foreignKey: "departmentId",
  otherKey: "projectTeamId",
  as: "members",
});

ProjectTeam.belongsToMany(Department, {
  through: DepartmentMember,
  foreignKey: "projectTeamId",
  otherKey: "departmentId",
  as: "departments",
});
/* =====================================================
   NIC INDUSTRY ↔ PROJECT
===================================================== */

NicCode.hasMany(ProjReg, {
  foreignKey: "nicCode",
  as: "projects",
});

ProjReg.belongsTo(NicCode, {
  foreignKey: "nicCode",
  as: "industry",
});

ProjectCharterReview.hasMany(
  ProjectCharterReviewComment,
  {
    foreignKey: "reviewId",
    as: "comments",
    onDelete: "CASCADE",
  }
);

ProjectCharterReviewComment.belongsTo(
  ProjectCharterReview,
  {
    foreignKey: "reviewId",
    as: "review",
  }
);
/* =====================================================
   EXPORT
===================================================== */
module.exports = {
  ProjReg,
  ProjectTeam,
  ProjectCharter,
  ProjectVersion,
  CSF,
  KRA,
  SubKRA,
  document,
  Department,
  DepartmentMember,
  NicCode,
  ProjectCharterReview,
  ProjectCharterReviewComment,
  project_requests,
  ProjectPhaseStatus,
};
