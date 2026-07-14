const {
  ProjReg,
  ProjectCharter,
  ProjectVersion,
  CSF,
  KRA, 
  SubKRA,
  ProjectTeam,
  ProjectCharterReview,
} = require("../models");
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
      csfs = [],
    } = req.body;

    const project = await ProjReg.findByPk(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    const isLeader =
      project.ProjectLeaderId === userId;

    const isMember =
      await ProjectTeam.findOne({
        where: {
          projectId,
          userId,
        },
      });

    if (!isLeader && !isMember) {
      return res.status(403).json({
        message:
          "Only project members can create a charter",
      });
    }

    const existingCharter =
      await ProjectCharter.findOne({
        where: {
          projectId,
        },
      });

    if (existingCharter) {
      return res.status(409).json({
        message:
          "Charter already exists. Create a new version instead.",
      });
    }

    /* ===============================
       CSF WEIGHT VALIDATION
    =============================== */

    const totalWeight = csfs.reduce(
      (sum, csf) =>
        sum + Number(csf.weight || 0),
      0
    );

    if (totalWeight !== 100) {
      return res.status(400).json({
        message:
          "CSF weights must sum to 100",
        totalWeight,
      });
    }

    /* ===============================
       CREATE CHARTER
    =============================== */

    const charter =
      await ProjectCharter.create(
        {
          projectId,
        },
        { transaction }
      );

    /* ===============================
       CREATE VERSION
    =============================== */

    const version =
      await ProjectVersion.create(
        {
          charterId: charter.id,
          versionNumber: 1,
          createdBy: userId,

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
       CREATE CSF HIERARCHY
    =============================== */

    for (const csf of csfs) {

      const createdCSF =
        await CSF.create(
          {
            charterVersionId: version.id,

            objective: csf.objective,

            weight: csf.weight,

            projectedTRL:
              csf.trl,

            projectedBudget:
              csf.budget,

            startDate:
              csf.startDate,

            endDate:
              csf.endDate,
          },
          { transaction }
        );

      for (const kra of (csf.kras || [])) {

        const createdKRA =
          await KRA.create(
            {
              csfId:
                createdCSF.id,

              title:
                kra.title,

              description:
                kra.description,

              weight:
                kra.weight,

              displayOrder:
                kra.displayOrder || 1,
            },
            { transaction }
          );

        for (const subKra of (kra.subKras || [])) {

          await SubKRA.create(
            {
              kraId:
                createdKRA.id,

              title:
                subKra.title,

              description:
                subKra.description,

              weight:
                subKra.weight,

              displayOrder:
                subKra.displayOrder || 1,
            },
            { transaction }
          );

        }

      }

    }

    /* ===============================
       SET ACTIVE VERSION
    =============================== */

    await charter.update(
      {
        activeVersionId:
          version.id,
      },
      { transaction }
    );

    await transaction.commit();

    return res.status(201).json({
      message:
        "Project charter draft created successfully",
      charterId: charter.id,
      versionId: version.id,
    });

  } catch (err) {

    await transaction.rollback();

    console.error(
      "🔥 CREATE CHARTER FAILED",
      err
    );

    return res.status(500).json({
      message:
        "Failed to create charter",
    });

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
      include: [
        {
          model: CSF,
          as: "csfs",
          include: [
            {
              model: KRA,
              as: "kras",
              include: [
                {
                  model: SubKRA,
                  as: "subKras",
                },
              ],
            },
          ],
        },
      ],
    });

    if (!version) {
      return res.status(200).json({ charter: null });
    }

    // 🔥 FETCH PROJECT
    const project = await ProjReg.findByPk(projectId);

    /* ===============================
       DB → FRONTEND MAPPING
    =============================== */

    const mappedCSFs = (version.csfs || []).map((csf) => ({
      id: csf.id,

      objective: csf.objective || "",

      weight: Number(csf.weight) || 0,

      trl: Number(csf.projectedTRL) || 1,

      startDate: csf.startDate,

      endDate: csf.endDate,

      budget: Number(csf.projectedBudget) || 0,

      kras: (csf.kras || []).map((kra) => ({
        id: kra.id,

        title: kra.title || "",

        description: kra.description || "",

        weight: Number(kra.weight) || 0,

        displayOrder: kra.displayOrder,

        subKras: (kra.subKras || []).map((subKra) => ({
          id: subKra.id,

          title: subKra.title || "",

          description: subKra.description || "",

          weight: Number(subKra.weight) || 0,

          displayOrder: subKra.displayOrder,
        })),
      })),
    }));

    return res.status(200).json({
      charter: {
        id: version.id,

        // Project Details
        projectName: project?.name || null,
        industry: project?.industry || null,
        typeOfProject: project?.type || null,

        versionNumber: version.versionNumber,
        createdAt: version.createdAt,
        validationStatus: version.validationStatus,

        // Charter Fields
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
    console.error("🔥 GET ACTIVE CHARTER FAILED", err);

    return res.status(500).json({
      message: "Failed to fetch active charter",
    });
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

    // Fetch project details
    const project = await ProjReg.findByPk(projectId);

    const versions = await ProjectVersion.findAll({
      where: { charterId: charter.id },
      order: [["versionNumber", "DESC"]],
      attributes: [
        "id",
        "versionNumber",
        "createdAt",
        "validationStatus",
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
            "weight",
            "projectedTRL",
            "startDate",
            "endDate",
            "projectedBudget",
          ],
          include: [
            {
              model: KRA,
              as: "kras",
              attributes: [
                "id",
                "title",
                "description",
                "weight",
                "displayOrder",
              ],
              include: [
                {
                  model: SubKRA,
                  as: "subKras",
                  attributes: [
                    "id",
                    "title",
                    "description",
                    "weight",
                    "displayOrder",
                  ],
                },
              ],
            },
          ],
        },
      ],
    });

    const mappedVersions = versions.map((version) => ({
      id: version.id,

      versionNumber: version.versionNumber,

      createdAt: version.createdAt,

      validationStatus: version.validationStatus,

      projectAim: version.projectAim,

      mission: version.mission,

      vision: version.vision,

      problemIdentified: version.problemIdentified,

      rolesAndResponsibilities: version.rolesAndResponsibilities,

      projectstart: version.projectstart,

      projectend: version.projectend,

      risksAndAssumptions: version.risksAndAssumptions,

      csfs: (version.csfs || []).map((csf) => ({
        id: csf.id,

        objective: csf.objective,

        weight: Number(csf.weight) || 0,

        trl: Number(csf.projectedTRL) || 1,

        startDate: csf.startDate,

        endDate: csf.endDate,

        budget: Number(csf.projectedBudget) || 0,

        kras: (csf.kras || []).map((kra) => ({
          id: kra.id,

          title: kra.title,

          description: kra.description,

          weight: Number(kra.weight) || 0,

          displayOrder: kra.displayOrder,

          subKras: (kra.subKras || []).map((subKra) => ({
            id: subKra.id,

            title: subKra.title,

            description: subKra.description,

            weight: Number(subKra.weight) || 0,

            displayOrder: subKra.displayOrder,
          })),
        })),
      })),
    }));

    return res.status(200).json({
      activeVersionId: charter.activeVersionId,

      project: {
        projectName: project?.name || null,
        industry: project?.industry || null,
        typeOfProject: project?.type || null,
      },

      versions: mappedVersions,
    });

  } catch (err) {
    console.error("🔥 GET CHARTER VERSIONS FAILED", err);

    return res.status(500).json({
      message: "Failed to fetch charter versions",
    });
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
          include: [
            {
              model: KRA,
              as: "kras",
              include: [
                {
                  model: SubKRA,
                  as: "subKras",
                },
              ],
            },
          ],
        },
        {
          model: ProjectCharter,
          as: "charter",
          attributes: ["projectId"],
        },
      ],
    });

    if (!version) {
      return res.status(404).json({
        message: "Charter version not found",
      });
    }

    // Fetch project info
    const project = await ProjReg.findByPk(
      version.charter.projectId
    );

    /* ===============================
       DB → FRONTEND MAPPING
    =============================== */

    const mappedCSFs = (version.csfs || []).map((csf) => ({
      id: csf.id,

      objective: csf.objective || "",

      weight: Number(csf.weight) || 0,

      trl: Number(csf.projectedTRL) || 1,

      startDate: csf.startDate,

      endDate: csf.endDate,

      budget: Number(csf.projectedBudget) || 0,

      kras: (csf.kras || []).map((kra) => ({
        id: kra.id,

        title: kra.title || "",

        description: kra.description || "",

        weight: Number(kra.weight) || 0,

        displayOrder: kra.displayOrder,

        subKras: (kra.subKras || []).map((subKra) => ({
          id: subKra.id,

          title: subKra.title || "",

          description: subKra.description || "",

          weight: Number(subKra.weight) || 0,

          displayOrder: subKra.displayOrder,
        })),
      })),
    }));

    return res.status(200).json({
      version: {
        id: version.id,

        // Project Info
        projectName: project?.name || null,
        industry: project?.industry || null,
        typeOfProject: project?.type || null,

        versionNumber: version.versionNumber,
        createdAt: version.createdAt,
        validationStatus: version.validationStatus,

        // Charter Fields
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

    return res.status(500).json({
      message: "Failed to fetch charter version",
    });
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
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const userId = req.user.id;
    const { baseVersionId } = req.params;

    /**
     * Fetch base version with complete hierarchy
     */
    const baseVersion = await ProjectVersion.findByPk(baseVersionId, {
      include: [
        {
          model: CSF,
          as: "csfs",
          include: [
            {
              model: KRA,
              as: "kras",
              include: [
                {
                  model: SubKRA,
                  as: "subKras",
                },
              ],
            },
          ],
        },
        {
          model: ProjectCharter,
          as: "charter",
        },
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
      return res.status(404).json({
        message: "Project not found",
      });
    }

    /**
     * Membership check
     */
    const isLeader =
      project.ProjectLeaderId === userId;

    const isMember =
      await ProjectTeam.findOne({
        where: {
          projectId: project.id,
          userId,
        },
      });

    if (!isLeader && !isMember) {
      return res.status(403).json({
        message:
          "Only project members can create a new charter version",
      });
    }

    /**
     * Only ACCEPTED versions can be cloned
     */
    if (baseVersion.validationStatus !== "ACCEPTED") {
      return res.status(409).json({
        message:
          "New version can only be created from an ACCEPTED charter",
      });
    }

    /**
     * Determine next version number
     */
    const latestVersion =
      await ProjectVersion.findOne({
        where: {
          charterId: charter.id,
        },
        order: [["versionNumber", "DESC"]],
      });

    const nextVersionNumber =
      latestVersion
        ? latestVersion.versionNumber + 1
        : 1;

    /**
     * Create Draft Version
     */
    const newVersion =
      await ProjectVersion.create(
        {
          charterId: charter.id,

          versionNumber:
            nextVersionNumber,

          createdBy: userId,

          projectAim:
            baseVersion.projectAim,

          mission:
            baseVersion.mission,

          vision:
            baseVersion.vision,

          problemIdentified:
            baseVersion.problemIdentified,

          rolesAndResponsibilities:
            baseVersion.rolesAndResponsibilities,

          projectstart:
            baseVersion.projectstart,

          projectend:
            baseVersion.projectend,

          risksAndAssumptions:
            baseVersion.risksAndAssumptions,

          validationStatus:
            "DRAFT",
        },
        { transaction }
      );

    /**
     * Clone Complete Hierarchy
     */
    for (const csf of (baseVersion.csfs || [])) {

      const newCSF =
        await CSF.create(
          {
            charterVersionId:
              newVersion.id,

            objective:
              csf.objective,

            weight:
              csf.weight,

            projectedTRL:
              csf.projectedTRL,

            projectedBudget:
              csf.projectedBudget,

            startDate:
              csf.startDate,

            endDate:
              csf.endDate,
          },
          { transaction }
        );

      for (const kra of (csf.kras || [])) {

        const newKRA =
          await KRA.create(
            {
              csfId:
                newCSF.id,

              title:
                kra.title,

              description:
                kra.description,

              weight:
                kra.weight,

              displayOrder:
                kra.displayOrder,
            },
            { transaction }
          );

        for (const subKra of (kra.subKras || [])) {

          await SubKRA.create(
            {
              kraId:
                newKRA.id,

              title:
                subKra.title,

              description:
                subKra.description,

              weight:
                subKra.weight,

              displayOrder:
                subKra.displayOrder,
            },
            { transaction }
          );

        }

      }

    }

    await transaction.commit();

    return res.status(201).json({
      message:
        "New charter draft version created successfully",

      versionId:
        newVersion.id,

      versionNumber:
        newVersion.versionNumber,
    });

  } catch (err) {

    await transaction.rollback();

    console.error(
      "CREATE NEW VERSION FAILED",
      err
    );

    return res.status(500).json({
      message:
        "Failed to create new charter version",
    });

  }
};
const updateCharterVersion = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        message: "Unauthorized",
      });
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
      csfs = [],
    } = req.body;

    /**
     * Fetch version
     */
    const version = await ProjectVersion.findByPk(versionId, {
      include: [
        {
          model: ProjectCharter,
          as: "charter",
        },
      ],
    });

    if (!version) {
      return res.status(404).json({
        message: "Version not found",
      });
    }

    /**
     * Only draft versions are editable
     */
    if (version.validationStatus !== "DRAFT") {
      return res.status(409).json({
        message: "Only draft versions can be edited",
      });
    }

    /**
     * Project membership check
     */
    const project = await ProjReg.findByPk(
      version.charter.projectId
    );

    const isLeader =
      project.ProjectLeaderId === userId;

    const isMember =
      await ProjectTeam.findOne({
        where: {
          projectId: project.id,
          userId,
        },
      });

    if (!isLeader && !isMember) {
      return res.status(403).json({
        message:
          "Only project members can edit drafts",
      });
    }

    /**
     * Validate CSF weights
     */
    const totalWeight = csfs.reduce(
      (sum, csf) =>
        sum + Number(csf.weight || 0),
      0
    );

    if (totalWeight !== 100) {
      return res.status(400).json({
        message:
          "CSF weights must sum to 100",
        totalWeight,
      });
    }

    /**
     * Update charter version fields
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
     * Remove existing hierarchy
     * CASCADE deletes KRAs and SubKRAs
     */
    await CSF.destroy({
      where: {
        charterVersionId: versionId,
      },
      transaction,
    });

    /**
     * Recreate hierarchy
     */
    for (const csf of csfs) {

      const createdCSF =
        await CSF.create(
          {
            charterVersionId:
              versionId,

            objective:
              csf.objective,

            weight:
              csf.weight,

            projectedTRL:
              csf.trl,

            projectedBudget:
              csf.budget,

            startDate:
              csf.startDate,

            endDate:
              csf.endDate,
          },
          { transaction }
        );

      for (const kra of (csf.kras || [])) {

        const createdKRA =
          await KRA.create(
            {
              csfId:
                createdCSF.id,

              title:
                kra.title,

              description:
                kra.description,

              weight:
                kra.weight,

              displayOrder:
                kra.displayOrder || 1,
            },
            { transaction }
          );

        for (const subKra of (kra.subKras || [])) {

          await SubKRA.create(
            {
              kraId:
                createdKRA.id,

              title:
                subKra.title,

              description:
                subKra.description,

              weight:
                subKra.weight,

              displayOrder:
                subKra.displayOrder || 1,
            },
            { transaction }
          );

        }

      }

    }

    await transaction.commit();

    return res.status(200).json({
      message:
        "Charter draft updated successfully",
      versionId,
    });

  } catch (err) {

    await transaction.rollback();

    console.error(
      "UPDATE CHARTER VERSION FAILED",
      err
    );

    return res.status(500).json({
      message:
        "Failed to update charter version",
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

const getProjectTaskTargets = async (req, res) => {
  try {
    const { projectId } = req.params;

    // Get active charter version
    const charter = await ProjectCharter.findOne({
      where: { projectId },
      attributes: ["activeVersionId"],
      raw: true,
    });

    if (!charter?.activeVersionId) {
      return res.status(200).json({ data: [] });
    }

    // Fetch complete hierarchy
    const csfs = await CSF.findAll({
      where: {
        charterVersionId: charter.activeVersionId,
      },
      include: [
        {
          model: KRA,
          as: "kras",
          include: [
            {
              model: SubKRA,
              as: "subKras",
            },
          ],
        },
      ],
      order: [
        [{ model: KRA, as: "kras" }, "displayOrder", "ASC"],
        [
          { model: KRA, as: "kras" },
          { model: SubKRA, as: "subKras" },
          "displayOrder",
          "ASC",
        ],
      ],
    });

    const targets = [];

    for (const csf of csfs) {
      for (const kra of csf.kras || []) {

        // KRA without SubKRAs is a valid task target
        if (!kra.subKras || kra.subKras.length === 0) {

          targets.push({
            id: kra.id,
            type: "KRA",

            title: kra.title,

            parentId: null,

            csfId: csf.id,

            csfObjective: csf.objective,

            level: 1,

            hasChildren: false,
          });

        } else {

          // Parent KRA (disabled in dropdown)
          targets.push({
            id: kra.id,
            type: "KRA",

            title: kra.title,

            parentId: null,

            csfId: csf.id,

            csfObjective: csf.objective,

            level: 1,

            hasChildren: true,
          });

          // Every SubKRA becomes selectable
          for (const sub of kra.subKras) {

            targets.push({
              id: sub.id,
              type: "SUB_KRA",

              title: sub.title,

              parentId: kra.id,

              parentTitle: kra.title,

              csfId: csf.id,

              csfObjective: csf.objective,

              level: 2,

              hasChildren: false,
            });

          }

        }

      }
    }

    return res.status(200).json({
      data: targets,
    });

  } catch (err) {

    console.error("❌ GET PROJECT TASK TARGETS FAILED:", err);

    return res.status(500).json({
      message: "Failed to fetch task targets",
    });

  }
};


const validateTaskTarget = async (req, res) => {
  try {
    const { projectId, targetId, targetType } = req.body;

    if (!projectId || !targetId || !targetType) {
      return res.status(400).json({
        valid: false,
        message: "projectId, targetId and targetType are required",
      });
    }

    /**
     * Get active charter
     */
    const charter = await ProjectCharter.findOne({
      where: { projectId },
      attributes: ["activeVersionId"],
      raw: true,
    });

    if (!charter?.activeVersionId) {
      return res.status(404).json({
        valid: false,
        message: "No active charter found",
      });
    }

    /**
     * Validate KRA
     */
    if (targetType === "KRA") {

      const kra = await KRA.findOne({
        where: {
          id: targetId,
        },
        include: [
          {
            model: CSF,
            as: "csf",
            where: {
              charterVersionId: charter.activeVersionId,
            },
            attributes: [],
          },
          {
            model: SubKRA,
            as: "subKras",
            attributes: ["id"],
          },
        ],
      });

      if (!kra) {
        return res.status(404).json({
          valid: false,
          message: "KRA not found",
        });
      }

      if (kra.subKras.length > 0) {
        return res.status(400).json({
          valid: false,
          message:
            "Tasks cannot be assigned to a KRA that contains Sub KRAs.",
        });
      }

      return res.status(200).json({
        valid: true,
      });
    }

    /**
     * Validate SubKRA
     */
    if (targetType === "SUB_KRA") {

      const subKra = await SubKRA.findOne({
        where: {
          id: targetId,
        },
        include: [
          {
            model: KRA,
            as: "kra",
            include: [
              {
                model: CSF,
                as: "csf",
                where: {
                  charterVersionId:
                    charter.activeVersionId,
                },
                attributes: [],
              },
            ],
          },
        ],
      });

      if (!subKra) {
        return res.status(404).json({
          valid: false,
          message: "Sub KRA not found",
        });
      }

      return res.status(200).json({
        valid: true,
      });
    }

    return res.status(400).json({
      valid: false,
      message: "Invalid target type",
    });

  } catch (err) {

    console.error("VALIDATE TASK TARGET FAILED", err);

    return res.status(500).json({
      valid: false,
      message: "Validation failed",
    });

  }
};

const getTaskTargetDetails = async (req, res) => {
  try {

    const { targetType, targetId } = req.params;

    /**
     * KRA
     */
    if (targetType === "KRA") {

      const kra = await KRA.findByPk(targetId, {
        include: [
          {
            model: CSF,
            as: "csf",
            attributes: [
              "id",
              "objective",
            ],
          },
        ],
      });

      if (!kra) {
        return res.status(404).json({
          message: "KRA not found",
        });
      }

      return res.status(200).json({
        id: kra.id,

        type: "KRA",

        title: kra.title,

        description: kra.description,

        weight: kra.weight,

        csf: {
          id: kra.csf.id,
          objective: kra.csf.objective,
        },
      });

    }

    /**
     * SUB KRA
     */
    if (targetType === "SUB_KRA") {

      const subKra = await SubKRA.findByPk(targetId, {
        include: [
          {
            model: KRA,
            as: "kra",
            include: [
              {
                model: CSF,
                as: "csf",
                attributes: [
                  "id",
                  "objective",
                ],
              },
            ],
          },
        ],
      });

      if (!subKra) {
        return res.status(404).json({
          message: "Sub KRA not found",
        });
      }

      return res.status(200).json({

        id: subKra.id,

        type: "SUB_KRA",

        title: subKra.title,

        description: subKra.description,

        weight: subKra.weight,

        parent: {
          id: subKra.kra.id,
          title: subKra.kra.title,
        },

        csf: {
          id: subKra.kra.csf.id,
          objective: subKra.kra.csf.objective,
        },

      });

    }

    return res.status(400).json({
      message: "Invalid target type",
    });

  } catch (err) {

    console.error(err);

    return res.status(500).json({
      message: "Failed to fetch task target",
    });

  }
};
module.exports = { createCharter, getActiveCharterByProject,
   getCharterVersionsByProject, getCharterVersionById,
    acceptCharterVersion, createNewCharterVersion,
     updateCharterVersion, getProjectCSFs, getProjectRoles, 
     submitCharterForReview, reviewCharter, getCharterReviews,
      addReviewComment, getReviewComments, getProjectTaskTargets, validateTaskTarget, getTaskTargetDetails };