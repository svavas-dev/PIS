const { ProjReg, ProjectCharter, ProjectVersion, CSF } = require("../models");
const sequelize = require("../../PIS/config/db");
const { createCharterSchema } = require("../validation/charter.validation");

const createCharter = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    /* ============================
       AUTH CONTEXT
    ============================= */

    if (!req.user || !req.user.id) {
      console.error("❌ AUTH ERROR: req.user missing");
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const projectId = req.params.projectId;

    /* ============================
       PAYLOAD VALIDATION (JOI)
    ============================= */

    const { error, value } = createCharterSchema.validate(req.body, {
      abortEarly: false,
    });

    if (error) {
      console.error("❌ JOI VALIDATION FAILED", {
        errors: error.details.map(d => d.message),
      });

      return res.status(400).json({
        message: "Invalid charter payload",
        errors: error.details.map(d => d.message),
      });
    }

    const {
      projectAim,
      stakeholders,
      sponsor,
      approvalDate,
      risksAndChallenges,
      csfs,
    } = value;

    /* ============================
       PROJECT & OWNERSHIP CHECK
    ============================= */

    const project = await ProjReg.findByPk(projectId);

    if (!project) {
      console.error(`❌ PROJECT NOT FOUND: ${projectId}`);
      return res.status(404).json({ message: "Project not found" });
    }

    if (project.ProjectLeaderId !== userId) {
      console.error("❌ AUTH ERROR: User not project leader", {
        userId,
        leaderId: project.ProjectLeaderId,
      });

      return res.status(403).json({
        message: "Only project leader can create charter",
      });
    }

    /* ============================
       EXISTING CHARTER CHECK
    ============================= */

    const existingCharter = await ProjectCharter.findOne({
      where: { projectId },
    });

    if (existingCharter) {
      console.error("❌ CHARTER EXISTS", { projectId });
      return res.status(409).json({
        message: "Charter already exists. Create a new version instead.",
      });
    }

    /* ============================
       CSF WEIGHT VALIDATION
    ============================= */

    const totalWeight = csfs.reduce(
      (sum, csf) => sum + Number(csf.weight || 0),
      0
    );

    if (totalWeight !== 100) {
      console.error("❌ CSF WEIGHT MISMATCH", {
        totalWeight,
        csfs: csfs.map(c => ({ objective: c.objective, weight: c.weight })),
      });

      return res.status(400).json({
        message: "CSF weights must sum to 100",
        totalWeight,
      });
    }

    /* ============================
       CREATE CHARTER CONTAINER
    ============================= */

    const charter = await ProjectCharter.create(
      { projectId },
      { transaction }
    );

    /* ============================
       CREATE VERSION v1
    ============================= */

    const version = await ProjectVersion.create(
      {
        charterId: charter.id,
        versionNumber: 1,
        createdBy: userId,

        projectAim,
        stakeholders,
        sponsor,
        approvalDate,
        risksAndChallenges,

        validationStatus: "DRAFT",
      },
      { transaction }
    );

    /* ============================
       CREATE CSFs
    ============================= */

    const csfRows = csfs.map(csf => ({
      charterVersionId: version.id,
      objective: csf.objective,
      targetOutcome: csf.targetOutcome,
      weight: csf.weight,
      projectedTRL: csf.projectedTRL,
      projectedTimeline: csf.projectedTimeline,
      projectedBudget: csf.projectedBudget,
    }));

    await CSF.bulkCreate(csfRows, { transaction });

    /* ============================
       SET ACTIVE VERSION
    ============================= */

    await charter.update(
      { activeVersionId: version.id },
      { transaction }
    );

    await transaction.commit();

    console.log("✅ CHARTER CREATED", {
      projectId,
      charterId: charter.id,
      versionId: version.id,
    });

    return res.status(201).json({
      message: "Project charter created successfully",
      charterId: charter.id,
      versionId: version.id,
    });

  } catch (err) {
    await transaction.rollback();

    console.error("🔥 CREATE CHARTER FAILED", {
      error: err.message,
      stack: err.stack,
    });

    return res.status(500).json({
      message: "Failed to create charter",
    });
  }
};

module.exports = { createCharter };
