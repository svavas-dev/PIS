const { ProjReg, ProjectCharter, ProjectVersion, CSF, ProjectTeam, ProjectCharterReview } = require("../models");
const sequelize = require('../config/db')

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
      mission,
      vision,
      problemIdentified,
      rolesAndResponsibilities,
      projectstart,
      projectend,
      risksAndAssumptions,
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

        // 🔥 UPDATED FIELDS
        projectAim,
        mission,
        vision,
        problemIdentified,
        rolesAndResponsibilities,

        projectstart,
        projectend,

        risksAndAssumptions,

        validationStatus: "DRAFT",
      },
      { transaction }
    );

    /* ===============================
       🔥 FRONTEND → DB MAPPING
    =============================== */
    const csfRows = csfs.map(csf => ({
      charterVersionId: version.id,

      objective: csf.objective,
      targetOutcome: csf.keyDeliverables,
      projectedTRL: csf.trl,
      projectedBudget: csf.budget,
      weight: csf.weight,
      startDate: csf.startDate,
      endDate: csf.endDate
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

    // 🔥 FETCH PROJECT (for auto fields)
    const project = await ProjReg.findByPk(projectId);

    /* ===============================
       🔥 DB → FRONTEND SAFE MAPPING
    =============================== */
    const mappedCSFs = (version.csfs || []).map((csf) => {
      return {
        id: csf.id,
        objective: csf.objective || "",
        keyDeliverables: csf.targetOutcome || "",
        weight: Number(csf.weight) || 0,
        trl: Number(csf.projectedTRL) || 1,
        startDate: csf.startDate,
        endDate: csf.endDate,
        budget: Number(csf.projectedBudget) || 0,
      };
    });

    return res.status(200).json({
      charter: {
        id: version.id,

        // 🔥 AUTO-FETCHED (from ProjReg)
        projectName: project?.name || null,
        industry: project?.industry || null,
        typeOfProject: project?.type || null,

        versionNumber: version.versionNumber,
        createdAt: version.createdAt,
        validationStatus: version.validationStatus,

        // 🔥 UPDATED FIELDS
        projectAim: version.projectAim,
        mission: version.mission,
        vision: version.vision,
        problemIdentified: version.problemIdentified,
        rolesAndResponsibilities: version.rolesAndResponsibilities,

        projectstart: version.projectstart,
        projectend: version.projectend,

        risksAndAssumptions: version.risksAndAssumptions,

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

    // 🔥 fetch project (for auto fields)
    const project = await ProjReg.findByPk(projectId);

    const versions = await ProjectVersion.findAll({
      where: { charterId: charter.id },
      order: [["versionNumber", "DESC"]],
      attributes: [
        "id",
        "versionNumber",
        "createdAt",
        "validationStatus",

        // 🔥 new fields
        "projectAim",
        "mission",
        "vision",
        "problemIdentified",
        "rolesAndResponsibilities",
        "projectstart",
        "projectend",
        "risksAndAssumptions",
      ],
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
            "startDate",
            "endDate",
            "projectedBudget",
          ],
        },
      ],
    });

    return res.status(200).json({
      activeVersionId: charter.activeVersionId,
      project: {
        projectName: project?.name || null,
        industry: project?.industry || null,
        typeOfProject: project?.type || null,
      },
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
      attributes: [
        "id",
        "versionNumber",
        "createdAt",
        "validationStatus",

        // 🔥 new fields
        "projectAim",
        "mission",
        "vision",
        "problemIdentified",
        "rolesAndResponsibilities",
        "projectstart",
        "projectend",
        "risksAndAssumptions",
      ],
      include: [
        {
          model: CSF,
          as: "csfs",
        },
        {
          model: ProjectCharter,
          as: "charter",
          attributes: ["projectId"],
        },
      ],
    });

    if (!version) {
      return res.status(404).json({ message: "Charter version not found" });
    }

    // 🔥 fetch project info
    const project = await ProjReg.findByPk(version.charter.projectId);

    /* ===============================
       🔥 SAFE CSF MAPPING
    =============================== */
    const mappedCSFs = (version.csfs || []).map((csf) => ({
      id: csf.id,
      objective: csf.objective || "",
      keyDeliverables: csf.targetOutcome || "",
      weight: Number(csf.weight) || 0,
      trl: Number(csf.projectedTRL) || 1,
      startDate: csf.startDate,
      endDate: csf.endDate,
      budget: Number(csf.projectedBudget) || 0,
    }));

    return res.status(200).json({
      version: {
        id: version.id,

        // 🔥 project info
        projectName: project?.name || null,
        industry: project?.industry || null,
        typeOfProject: project?.type || null,

        versionNumber: version.versionNumber,
        createdAt: version.createdAt,
        validationStatus: version.validationStatus,

        // 🔥 charter fields
        projectAim: version.projectAim,
        mission: version.mission,
        vision: version.vision,
        problemIdentified: version.problemIdentified,
        rolesAndResponsibilities: version.rolesAndResponsibilities,

        projectstart: version.projectstart,
        projectend: version.projectend,

        risksAndAssumptions: version.risksAndAssumptions,

        csfs: mappedCSFs,
      },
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
      return res.status(401).json({
        message: "Unauthorized",
      });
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
          attributes: ["id", "projectId"],
        },
      ],
      transaction,
    });

    if (!version) {
      await transaction.rollback();
      return res.status(404).json({
        message: "Charter version not found",
      });
    }

    const charter = version.charter;

    if (!charter) {
      await transaction.rollback();
      return res.status(500).json({
        message: "Charter relation missing on version",
      });
    }

    /* ===============================
       2️⃣ Fetch Project
    =============================== */
    const project = await ProjReg.findByPk(
      charter.projectId,
      { transaction }
    );

    if (!project) {
      await transaction.rollback();
      return res.status(404).json({
        message: "Project not found",
      });
    }

    /* ===============================
       3️⃣ Only Leader Can Accept
    =============================== */
    if (project.ProjectLeaderId !== userId) {
      await transaction.rollback();
      return res.status(403).json({
        message:
          "Only project leader can activate a charter",
      });
    }

    /* ===============================
       4️⃣ Must Be SUBMITTED
    =============================== */
    if (version.validationStatus !== "SUBMITTED") {
      await transaction.rollback();
      return res.status(409).json({
        message:
          "Only submitted charter versions can be activated",
      });
    }

    /* ===============================
       5️⃣ Check Mentor Reviews
    =============================== */

    const totalReviews =
      await ProjectCharterReview.count({
        where: {
          charterVersionId: version.id,
        },
        transaction,
      });

    /*
      No mentors assigned
      → allow activation directly
    */
    if (totalReviews > 0) {

      const pendingReviews =
        await ProjectCharterReview.count({
          where: {
            charterVersionId: version.id,
            decision: "PENDING",
          },
          transaction,
        });

      if (pendingReviews > 0) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "All mentor reviews must be completed before activation",
        });
      }

      const feedbackReviews =
        await ProjectCharterReview.count({
          where: {
            charterVersionId: version.id,
            decision: "FEEDBACK",
          },
          transaction,
        });

      if (feedbackReviews > 0) {
        await transaction.rollback();

        return res.status(400).json({
          message:
            "Mentor feedback exists. Resolve feedback before activating charter",
        });
      }
    }

    /* ===============================
       6️⃣ Archive Old Accepted Version
    =============================== */
    await ProjectVersion.update(
      {
        validationStatus: "ARCHIVED",
      },
      {
        where: {
          charterId: charter.id,
          validationStatus: "ACCEPTED",
        },
        transaction,
      }
    );

    /* ===============================
       7️⃣ Accept This Version
    =============================== */
    await version.update(
      {
        validationStatus: "ACCEPTED",
      },
      { transaction }
    );

    /* ===============================
       8️⃣ Make Active
    =============================== */
    await charter.update(
      {
        activeVersionId: version.id,
      },
      { transaction }
    );

    await transaction.commit();

    return res.status(200).json({
      message:
        "Charter version accepted successfully",
      acceptedVersionId: version.id,
    });

  } catch (err) {

    await transaction.rollback();

    console.error(
      "🔥 ACCEPT CHARTER FAILED",
      err
    );

    return res.status(500).json({
      message:
        "Failed to accept charter version",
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

        // 🔥 CLONE ALL NEW FIELDS
        projectAim: baseVersion.projectAim,
        mission: baseVersion.mission,
        vision: baseVersion.vision,
        problemIdentified: baseVersion.problemIdentified,
        rolesAndResponsibilities: baseVersion.rolesAndResponsibilities,

        projectstart: baseVersion.projectstart,
        projectend: baseVersion.projectend,

        risksAndAssumptions: baseVersion.risksAndAssumptions,

        validationStatus: "DRAFT",
      },
      { transaction }
    );

    /**
     * Clone CSFs (UNCHANGED ✅)
     */
    const clonedCsfs = baseVersion.csfs.map(csf => ({
      charterVersionId: newVersion.id,
      objective: csf.objective,
      targetOutcome: csf.targetOutcome,
      weight: csf.weight,
      projectedTRL: csf.projectedTRL,
      startDate: csf.startDate,
      endDate: csf.endDate,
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
      mission,
      vision,
      problemIdentified,
      rolesAndResponsibilities,
      projectstart,
      projectend,
      risksAndAssumptions,
      csfs = [], // ✅ safety default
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
        mission,
        vision,
        problemIdentified,
        rolesAndResponsibilities,
        projectstart,
        projectend,
        risksAndAssumptions,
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
      startDate: csf.startDate,
      endDate: csf.endDate,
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
      return res.status(200).json({ data: [] });
    }

    const csfs = await CSF.findAll({
      where: { charterVersionId: charter.activeVersionId },
      attributes: ["id", "objective", "weight"], // <-- include weight
      raw: true,
    });

    return res.status(200).json({ data: csfs });

  } catch (err) {
    console.error("❌ getProjectCSFs error:", err);
    return res.status(500).json({ data: [] });
  }
};

const getProjectRoles = async (req, res) => {
  try {
    const { projectId } = req.params;

    // 1️⃣ Get charter
    const charter = await ProjectCharter.findOne({
      where: { projectId },
      attributes: ["activeVersionId"],
      raw: true,
    });

    if (!charter?.activeVersionId) {
      return res.status(200).json({ data: [] });
    }

    // 2️⃣ Get version
    const version = await ProjectVersion.findByPk(
      charter.activeVersionId,
      {
        attributes: ["rolesAndResponsibilities"],
        raw: true,
      }
    );

    if (!version) {
      return res.status(200).json({ data: [] });
    }

    return res.status(200).json({
      data: version.rolesAndResponsibilities || [],
    });

  } catch (err) {
    console.error("❌ GET PROJECT ROLES FAILED:", err);
    return res.status(500).json({
      message: "Failed to fetch roles and responsibilities",
    });
  }
};

const submitCharterForReview = async (req, res) => {

  const transaction =
    await sequelize.transaction();

  try {

    const userId = req.user.id;
    const { versionId } = req.params;

    const version =
      await ProjectVersion.findByPk(
        versionId,
        {
          include: [
            {
              model: ProjectCharter,
              as: "charter",
            },
          ],
          transaction,
        }
      );

    if (!version) {
      await transaction.rollback();

      return res.status(404).json({
        message:
          "Charter version not found",
      });
    }

    const project =
      await ProjReg.findByPk(
        version.charter.projectId,
        { transaction }
      );

    if (
      project.ProjectLeaderId !== userId
    ) {
      await transaction.rollback();

      return res.status(403).json({
        message:
          "Only leader can submit charter",
      });
    }

    if (
      version.validationStatus !==
      "DRAFT"
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message:
          "Only draft charters can be submitted",
      });
    }

    const mentors =
      await ProjectTeam.findAll({
        where: {
          projectId: project.id,
          category:
            "MENTORSHIP_AND_ADVISORY",
        },
        transaction,
      });

    await ProjectCharterReview.destroy({
      where: {
        charterVersionId: version.id,
      },
      transaction,
    });

    await ProjectCharterReview.bulkCreate(
      mentors.map((mentor) => ({
        charterVersionId:
          version.id,

        reviewerId:
          mentor.userId,

        reviewerRole:
          mentor.role,

        decision:
          "PENDING",
      })),
      { transaction }
    );

    await version.update(
      {
        validationStatus:
          "SUBMITTED",
      },
      { transaction }
    );

    await transaction.commit();

    return res.json({
      message:
        "Charter submitted for mentor review",
    });

  } catch (err) {

    await transaction.rollback();

    return res.status(500).json({
      message: err.message,
    });
  }
};


const reviewCharter = async (
  req,
  res
) => {

  try {

    const userId = req.user.id;

    const { versionId } =
      req.params;

    const {
      decision,
      feedback,
    } = req.body;

    const review =
      await ProjectCharterReview.findOne(
        {
          where: {
            charterVersionId:
              versionId,
            reviewerId:
              userId,
          },
        }
      );

    if (!review) {
      return res.status(403).json({
        message:
          "You are not a reviewer",
      });
    }

    await review.update({
      decision,
      feedback:
        feedback || null,
      reviewedAt:
        new Date(),
    });

    return res.json({
      message:
        "Review submitted successfully",
    });

  } catch (err) {

    return res.status(500).json({
      message: err.message,
    });
  }
};

const getCharterReviews =
  async (req, res) => {

    try {

      const reviews =
        await ProjectCharterReview.findAll(
          {
            where: {
              charterVersionId:
                req.params.versionId,
            },
            order: [
              ["createdAt", "ASC"],
            ],
          }
        );

      return res.json({
        reviews,
      });

    } catch (err) {

      return res.status(500).json({
        message:
          err.message,
      });
    }
  };

  const addReviewComment = async (req, res) => {
  try {

    const userId = req.user.id;

    const { reviewId } = req.params;

    const { message } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({
        message: "Message required",
      });
    }

    const review =
      await ProjectCharterReview.findByPk(
        reviewId
      );

    if (!review) {
      return res.status(404).json({
        message: "Review not found",
      });
    }

    const comment =
      await ProjectCharterReviewComment.create({
        reviewId,
        userId,
        message: message.trim(),
      });

    return res.status(201).json({
      comment,
    });

  } catch (err) {

    return res.status(500).json({
      message: err.message,
    });
  }
};

const getReviewComments = async (
  req,
  res
) => {

  try {

    const comments =
      await ProjectCharterReviewComment.findAll({
        where: {
          reviewId:
            req.params.reviewId,
        },
        order: [["createdAt", "ASC"]],
      });

    return res.status(200).json({
      comments,
    });

  } catch (err) {

    return res.status(500).json({
      message: err.message,
    });
  }
};
module.exports = { createCharter, getActiveCharterByProject,
   getCharterVersionsByProject, getCharterVersionById,
    acceptCharterVersion, createNewCharterVersion,
     updateCharterVersion, getProjectCSFs, getProjectRoles, submitCharterForReview, reviewCharter, getCharterReviews, addReviewComment, getReviewComments };