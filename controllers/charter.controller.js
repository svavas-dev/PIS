const { ProjReg, ProjectCharter, ProjectVersion, CSF, ProjectTeam } = require("../models");
const sequelize = require("../../PIS/config/db");

const createCharter = async (req, res) => {
  console.log("REQ BODY:", JSON.stringify(req.body, null, 2));

  const transaction = await sequelize.transaction();

  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const projectId = req.params.projectId;

    const {
      projectAim,
      stakeholders,
      sponsor,
      approvalDate,
      risksAndChallenges,
      csfs = [],   // ✅ default safety
    } = req.body;

    const project = await ProjReg.findByPk(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const isLeader = project.ProjectLeaderId === userId;

    const isMember = await ProjectTeam.findOne({
      where: { projectId, userId },
    });

    if (!isLeader && !isMember) {
      return res.status(403).json({
        message: "Only project members can create a charter",
      });
    }

    const existingCharter = await ProjectCharter.findOne({
      where: { projectId },
    });

    if (existingCharter) {
      return res.status(409).json({
        message: "Charter already exists. Create a new version instead.",
      });
    }

    /* ===============================
       ✅ CSF WEIGHT VALIDATION
    =============================== */
    const totalWeight = csfs.reduce(
      (sum, csf) => sum + Number(csf.weight || 0),
      0
    );

    if (totalWeight !== 100) {
      return res.status(400).json({
        message: "CSF weights must sum to 100",
        totalWeight,
      });
    }

    /* ===============================
       CREATE CHARTER + VERSION
    =============================== */
    const charter = await ProjectCharter.create(
      { projectId },
      { transaction }
    );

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

    /* ===============================
       🔥 FRONTEND → DB MAPPING
    =============================== */
    const csfRows = csfs.map(csf => ({
      charterVersionId: version.id,

      // direct
      objective: csf.objective,

      // renamed fields
      targetOutcome: csf.keyDeliverables,
      projectedTRL: csf.trl,
      projectedBudget: csf.budget,
      weight: csf.weight,

      // nested timeline stored as JSON
      projectedTimeline: JSON.stringify({
        start: csf.startDate,
        end: csf.endDate,
      }),
    }));

    await CSF.bulkCreate(csfRows, { transaction });

    await charter.update(
      { activeVersionId: version.id },
      { transaction }
    );

    await transaction.commit();

    return res.status(201).json({
      message: "Project charter draft created successfully",
      charterId: charter.id,
      versionId: version.id,
    });

  } catch (err) {
    await transaction.rollback();
    console.error("🔥 CREATE CHARTER FAILED", err);
    return res.status(500).json({ message: "Failed to create charter" });
  }
};

const getActiveCharterByProject = async (req, res) => {
  try {
    const projectId = req.params.projectId;

    const charter = await ProjectCharter.findOne({
      where: { projectId },
    });

    if (!charter || !charter.activeVersionId) {
      return res.status(200).json({ charter: null });
    }

    const version = await ProjectVersion.findByPk(charter.activeVersionId, {
      include: [{ model: CSF, as: "csfs" }],
    });

    if (!version) {
      return res.status(200).json({ charter: null });
    }

    /* ===============================
       🔥 DB → FRONTEND SAFE MAPPING
    =============================== */
    const mappedCSFs = (version.csfs || []).map((csf) => {
      let timeline = {};

      // ✅ timeline stored as STRING → convert back to object
      try {
        timeline = csf.projectedTimeline
          ? JSON.parse(csf.projectedTimeline)
          : {};
      } catch {
        timeline = {};
      }

      return {
        id: csf.id,
        objective: csf.objective || "",
        keyDeliverables: csf.targetOutcome || "",
        weight: Number(csf.weight) || 0,
        trl: Number(csf.projectedTRL) || 1,
        startDate: timeline.start || "",
        endDate: timeline.end || "",
        budget: Number(csf.projectedBudget) || 0,
      };
    });

    return res.status(200).json({
      charter: {
        id: version.id,
        versionNumber: version.versionNumber,
        createdAt: version.createdAt,
        validationStatus: version.validationStatus,
        projectAim: version.projectAim,
        stakeholders: version.stakeholders,
        sponsor: version.sponsor,
        risksAndChallenges: version.risksAndChallenges,
        csfs: mappedCSFs, // ✅ UI-ready
      },
    });

  } catch (err) {
    console.error("🔥 GET ACTIVE CHARTER FAILED", err);
    return res.status(500).json({ message: "Failed to fetch active charter" });
  }
};

const getCharterVersionsByProject = async (req, res) => {
  try {
    const projectId = req.params.projectId;

    const charter = await ProjectCharter.findOne({
      where: { projectId },
    });

    if (!charter) {
      return res.status(200).json({
        activeVersionId: null,
        versions: [],
      });
    }

const versions = await ProjectVersion.findAll({
  where: { charterId: charter.id },
  order: [["versionNumber", "DESC"]],
  include: [
    {
      model: CSF,
      as: "csfs",
      attributes: [
  "id",
  "objective",
  "targetOutcome",
  "weight",
  "projectedTRL",
  "projectedTimeline",
  "projectedBudget",
 
],
 // we only need count
    },
  ],
});


    return res.status(200).json({
      activeVersionId: charter.activeVersionId,
      versions,
    });

  } catch (err) {
    console.error("🔥 GET CHARTER VERSIONS FAILED", err);
    return res.status(500).json({ message: "Failed to fetch charter versions" });
  }
};
const getCharterVersionById = async (req, res) => {
  try {
    const versionId = req.params.versionId;

    const version = await ProjectVersion.findByPk(versionId, {
      include: [{ model: CSF, as: "csfs" }],
    });

    if (!version) {
      return res.status(404).json({ message: "Charter version not found" });
    }

    return res.status(200).json({
      version,
    });

  } catch (err) {
    console.error("🔥 GET CHARTER VERSION FAILED", err);
    return res.status(500).json({ message: "Failed to fetch charter version" });
  }
};
const acceptCharterVersion = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const { versionId } = req.params;

    /* ===============================
       1️⃣ Fetch Version WITH Charter
    =============================== */
    const version = await ProjectVersion.findByPk(versionId, {
      include: [
        {
          model: ProjectCharter,
          as: "charter",
        },
      ],
      transaction,
    });

    if (!version) {
      await transaction.rollback();
      return res.status(404).json({ message: "Charter version not found" });
    }

    /* ===============================
       2️⃣ Get Charter via alias
    =============================== */
    const charter = version.charter; // ✅ correct

    if (!charter) {
      await transaction.rollback();
      return res.status(500).json({
        message: "Charter relation missing on version",
      });
    }

    /* ===============================
       3️⃣ Fetch Project
    =============================== */
    const project = await ProjReg.findByPk(charter.projectId, { transaction });

    if (!project) {
      await transaction.rollback();
      return res.status(404).json({ message: "Project not found" });
    }

    /* ===============================
       4️⃣ Only Leader Can Accept
    =============================== */
    if (project.ProjectLeaderId !== userId) {
      await transaction.rollback();
      return res.status(403).json({
        message: "Only project leader can accept a charter",
      });
    }

    /* ===============================
       5️⃣ Only DRAFT can be accepted
    =============================== */
    if (version.validationStatus !== "DRAFT") {
      await transaction.rollback();
      return res.status(409).json({
        message: "Only DRAFT versions can be accepted",
      });
    }

    /* ===============================
       6️⃣ Archive old accepted version
    =============================== */
    await ProjectVersion.update(
      { validationStatus: "ARCHIVED" },
      {
        where: {
          charterId: charter.id,
          validationStatus: "ACCEPTED",
        },
        transaction,
      }
    );

    /* ===============================
       7️⃣ Accept this version
    =============================== */
    await version.update(
      { validationStatus: "ACCEPTED" },
      { transaction }
    );

    /* ===============================
       8️⃣ Set as ACTIVE version
    =============================== */
    await charter.update(
      { activeVersionId: version.id },
      { transaction }
    );

    await transaction.commit();

    return res.status(200).json({
      message: "Charter version accepted successfully",
      acceptedVersionId: version.id,
    });

  } catch (err) {
    await transaction.rollback();
    console.error("🔥 ACCEPT CHARTER FAILED", err);
    return res.status(500).json({
      message: "Failed to accept charter version",
      error: err.message,
    });
  }
};


const createNewCharterVersion = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const { baseVersionId } = req.params;

    /**
     * Fetch base version with CSFs
     */
    const baseVersion = await ProjectVersion.findByPk(baseVersionId, {
      include: [
        { model: CSF, as: "csfs" },
        { model: ProjectCharter, as: "charter" },
      ],
    });

    if (!baseVersion) {
      return res.status(404).json({
        message: "Base charter version not found",
      });
    }

    const charter = baseVersion.charter;

    /**
     * Fetch project
     */
    const project = await ProjReg.findByPk(charter.projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    /**
     * Membership check (leader OR team member)
     */
    const isLeader = project.ProjectLeaderId === userId;

    const isMember = await ProjectTeam.findOne({
      where: { projectId: project.id, userId },
    });

    if (!isLeader && !isMember) {
      return res.status(403).json({
        message: "Only project members can create a new charter version",
      });
    }

    /**
     * Only allow new version from ACCEPTED version
     * (prevents branching from random drafts)
     */
    if (baseVersion.validationStatus !== "ACCEPTED") {
      return res.status(409).json({
        message: "New version can only be created from an ACCEPTED charter",
      });
    }

    /**
     * Determine next version number
     */
    const latestVersion = await ProjectVersion.findOne({
      where: { charterId: charter.id },
      order: [["versionNumber", "DESC"]],
    });

    const nextVersionNumber = latestVersion
      ? latestVersion.versionNumber + 1
      : 1;

    /**
     * Create new DRAFT version
     */
    const newVersion = await ProjectVersion.create(
      {
        charterId: charter.id,
        versionNumber: nextVersionNumber,
        createdBy: userId,
        projectAim: baseVersion.projectAim,
        stakeholders: baseVersion.stakeholders,
        sponsor: baseVersion.sponsor,
        approvalDate: null,
        risksAndChallenges: baseVersion.risksAndChallenges,
        validationStatus: "DRAFT",
      },
      { transaction }
    );

    /**
     * Clone CSFs
     */
    const clonedCsfs = baseVersion.csfs.map(csf => ({
      charterVersionId: newVersion.id,
      objective: csf.objective,
      targetOutcome: csf.targetOutcome,
      weight: csf.weight,
      projectedTRL: csf.projectedTRL,
      projectedTimeline: csf.projectedTimeline,
      projectedBudget: csf.projectedBudget,
    }));

    await CSF.bulkCreate(clonedCsfs, { transaction });

    await transaction.commit();

    return res.status(201).json({
      message: "New charter draft version created successfully",
      versionId: newVersion.id,
      versionNumber: newVersion.versionNumber,
    });

  } catch (err) {
    await transaction.rollback();
    console.error("CREATE NEW VERSION FAILED", err);
    return res.status(500).json({
      message: "Failed to create new charter version",
    });
  }
};

const updateCharterVersion = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const { versionId } = req.params;

    const {
      projectAim,
      stakeholders,
      sponsor,
      approvalDate,
      risksAndChallenges,
      csfs,
    } = req.body;

    /**
     * Fetch version with charter
     */
    const version = await ProjectVersion.findByPk(versionId, {
      include: [{ model: ProjectCharter, as: "charter" }],
    });

    if (!version) {
      return res.status(404).json({ message: "Version not found" });
    }

    /**
     * Only DRAFT versions can be edited
     */
    if (version.validationStatus !== "DRAFT") {
      return res.status(409).json({
        message: "Only draft versions can be edited",
      });
    }

    /**
     * Get project for role check
     */
    const project = await ProjReg.findByPk(version.charter.projectId);

    const isLeader = project.ProjectLeaderId === userId;
    const isMember = await ProjectTeam.findOne({
      where: { projectId: project.id, userId },
    });

    if (!isLeader && !isMember) {
      return res.status(403).json({
        message: "Only project members can edit drafts",
      });
    }

    /**
     * CSF weight validation
     */
    const totalWeight = csfs.reduce(
      (sum, csf) => sum + Number(csf.weight || 0),
      0
    );

    if (totalWeight !== 100) {
      return res.status(400).json({
        message: "CSF weights must sum to 100",
        totalWeight,
      });
    }

    /**
     * Update main version fields
     */
    await version.update(
      {
        projectAim,
        stakeholders,
        sponsor,
        approvalDate,
        risksAndChallenges,
      },
      { transaction }
    );

    /**
     * Replace CSFs
     */
    await CSF.destroy({
      where: { charterVersionId: versionId },
      transaction,
    });

    const csfRows = csfs.map(csf => ({
      charterVersionId: versionId,
      objective: csf.objective,
      targetOutcome: csf.targetOutcome,
      weight: csf.weight,
      projectedTRL: csf.projectedTRL,
      projectedTimeline: csf.projectedTimeline,
      projectedBudget: csf.projectedBudget,
    }));

    await CSF.bulkCreate(csfRows, { transaction });

    await transaction.commit();

    return res.status(200).json({
      message: "Charter draft updated successfully",
      versionId,
    });

  } catch (err) {
    await transaction.rollback();
    console.error("UPDATE CHARTER VERSION FAILED", err);
    return res.status(500).json({
      message: "Failed to update charter version",
    });
  }
};
const getProjectCSFs = async (req, res) => {
  try {
    const { projectId } = req.params;

    const charter = await ProjectCharter.findOne({
      where: { projectId },
      attributes: ["activeVersionId"],
      raw: true,
    });

    if (!charter?.activeVersionId) {
      return res.status(200).json({ data: [] }); // MUST be data
    }

    const csfs = await CSF.findAll({
      where: { charterVersionId: charter.activeVersionId },
      attributes: ["id", "objective"],
      raw: true,
    });

    return res.status(200).json({ data: csfs }); // MUST be data

  } catch (err) {
    console.error("❌ getProjectCSFs error:", err);
    return res.status(500).json({ data: [] }); // NOT message
  }
};


module.exports = { createCharter, getActiveCharterByProject, getCharterVersionsByProject, getCharterVersionById, acceptCharterVersion, createNewCharterVersion, updateCharterVersion, getProjectCSFs };