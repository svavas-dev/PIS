const { ProjReg, ProjectTeam, ProjectVersion, CSF, ProjectCharter, NicCode, ProjectPhaseStatus } =  require("../models");
const createProjectRegistration = async (req, res) => {
  const transaction = await ProjReg.sequelize.transaction();

  try {
    /* ===============================
       AUTH CHECK
    ================================ */

    if (!req.user || !req.user.id) {
      return res.status(401).json({
        step: "AUTH_CHECK",
        message: "Unauthorized",
      });
    }

    const userId = req.user.id;

    /* ===============================
       REQUEST PAYLOAD
    ================================ */

    const {
      Teamname,
      projectTitle,
      projectCategory,
      projectPhase,
    } = req.body;

    /* ===============================
       REQUIRED FIELD VALIDATION
    ================================ */

    if (
      !Teamname ||
      !projectTitle ||
      !projectCategory ||
      !projectPhase
    ) {
      return res.status(400).json({
        step: "PAYLOAD_VALIDATION",
        message: "Missing required fields",
      });
    }

    /* ===============================
       NIC VALIDATION
    ================================ */

    const nic = await NicCode.findOne({
      where: {
        code: projectCategory,
      },
    });

    if (!nic) {
      return res.status(400).json({
        step: "NIC_VALIDATION",
        message: "Invalid NIC code selected",
      });
    }

    /* ===============================
       PROJECT CREATION
    ================================ */

    const newProject = await ProjReg.create(
      {
        ProjectLeaderId: userId,
        Teamname,
        projectTitle,
        nicCode: projectCategory,
        projectPhase,

        // Chatroom workspace will be created
        // after the project transaction commits.
        chat_workspace_id: null,
      },
      {
        transaction,
      }
    );

    /* ===============================
       TEAM ENTRY (LEADER + OWNER)
    ================================ */

    await ProjectTeam.create(
      {
        projectId: newProject.id,
        userId,
        projectRole: "LEADER",
        role: "Owner",
        category: "TEAM",
      },
      {
        transaction,
      }
    );

    /* ===============================
       COMMIT PIS TRANSACTION
    ================================ */

    await transaction.commit();

    /* =====================================================
       CHATROOM WORKSPACE CREATION
       ===================================================== */

    let chatWorkspaceId = null;

    try {
      const chatroomBaseUrl =
        process.env.CHATROOM_BASE_URL ||
        "http://localhost:5001";

      const chatroomUrl =
        `${chatroomBaseUrl}/api/workspaces`;

      const chatResponse = await axios.post(
        chatroomUrl,
        {
          name: `${newProject.projectTitle} Workspace`,
          description: `Chat workspace for project ${newProject.projectTitle}`,
        },
        {
          headers: {
            Authorization: req.headers.authorization,
          },
        }
      );

      /*
       * Expected Chatroom response:
       *
       * {
       *   data: {
       *     workspace: {
       *       id: "..."
       *     }
       *   }
       * }
       */

      chatWorkspaceId =
        chatResponse.data?.data?.workspace?.id ||
        chatResponse.data?.workspace?.id ||
        null;

      if (chatWorkspaceId) {
        await newProject.update({
          chat_workspace_id: chatWorkspaceId,
        });

        console.log(
          `💬 [PIS CHAT CREATED] Workspace ${chatWorkspaceId} linked to project ${newProject.id}`
        );
      } else {
        console.warn(
          "⚠️ [PIS CHAT CREATION WARNING]: Workspace created but ID was not returned"
        );
      }
    } catch (chatError) {
      /*
       * IMPORTANT:
       * Chatroom failure should NOT fail project creation.
       *
       * The PIS project already exists successfully.
       */

      console.warn(
        "⚠️ [PIS CHAT CREATION WARNING]:",
        chatError.response?.data ||
          chatError.message
      );
    }

    /* ===============================
       RESPONSE
    ================================ */

    return res.status(201).json({
      message: "Project registered successfully",

      data: {
        projectId: newProject.id,
        projectRole: "LEADER",
        role: "Owner",
        projectPhase: newProject.projectPhase,
        chatWorkspaceId,
      },
    });

  } catch (err) {

    /* ===============================
       ROLLBACK
    ================================ */

    if (!transaction.finished) {
      await transaction.rollback();
    }

    console.error(
      "CREATE PROJECT FAILED:",
      err
    );

    /* ===============================
       ENUM / MODEL VALIDATION
    ================================ */

    if (
      err.name === "SequelizeValidationError" ||
      err.name === "SequelizeDatabaseError"
    ) {
      return res.status(400).json({
        step: "MODEL_VALIDATION",
        message:
          err.errors?.[0]?.message ||
          err.message,
      });
    }

    return res.status(500).json({
      step: "SERVER_ERROR",
      message: err.message,
    });
  }
};
const { Op } = require("sequelize");


const getNicCodes = async (req, res) => {
  try {
    const { section, division } = req.query;

  

    const whereClause = {};

    if (section) {
      whereClause.section = section;
    }

    if (division) {
      whereClause.division = division;
    }

    const nicCodes = await NicCode.findAll({
      where: whereClause,
      attributes: [
        "code",
        "section",
        "division",
        "group_code",
        "name",
        "description",
      ],
      order: [["code", "ASC"]],
    });

    return res.status(200).json({
      count: nicCodes.length,
      data: nicCodes,
    });

  } catch (err) {
    console.error("NIC FETCH ERROR");
    console.error("Error:", err.message);

    return res.status(500).json({
      message: "Failed to fetch NIC codes",
      error: err.message,
    });
  }
};


const getMyProjects = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;

    const projects = await ProjReg.findAll({
      where: {
        [Op.or]: [
          { ProjectLeaderId: userId },
          { "$teamMembers.userId$": userId },
        ],
      },
      include: [
        {
          model: ProjectTeam,
          as: "teamMembers",
          attributes: ["userId"],
          required: false,
        },
      ],
      distinct: true,
      order: [["createdAt", "DESC"]],
    });

    const formattedProjects = projects.map((project) => {
      const p = project.toJSON();

      return {
        id: p.id,
        projectTitle: p.projectTitle,
        Teamname: p.Teamname,
        projectCategory: p.nicCode,     
        projectPhase: p.projectPhase,   
        memberCount: (p.teamMembers ? p.teamMembers.length : 0) + 1,
      };
    });

    return res.status(200).json({ data: formattedProjects });
  } catch (err) {
    console.error("GET MY PROJECTS FAILED:", err);
    return res.status(500).json({ message: "Failed to retrieve projects" });
  }
};
const getProjectById = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const projectId = req.params.id;

    const project = await ProjReg.findByPk(projectId, {
      include: [
        {
          model: ProjectTeam,
          as: "teamMembers",
          attributes: ["userId", "projectRole", "role", "category"], // 🔥 updated
          required: false,
        },
      ],
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    /* ===============================
       GET USER ROLE (NEW LOGIC 🔥)
    ================================ */

    const membership = project.teamMembers.find(
      (member) => member.userId === userId
    );

    const roleData = membership
      ? {
          projectRole: membership.projectRole,
          role: membership.role,
          category: membership.category,
        }
      : null;

    /* ===============================
       RESPONSE
    ================================ */

    return res.status(200).json({
      data: {
        id: project.id,
        Teamname: project.Teamname,
        projectTitle: project.projectTitle,
        projectCategory: project.nicCode,
        projectPhase: project.projectPhase,
        ProjectLeaderId: project.ProjectLeaderId,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
        teamMembers: project.teamMembers || [],
      },
      role: roleData, // 🔥 full role object
    });

  } catch (err) {
    console.error("GET PROJECT BY ID FAILED:", err);
    return res.status(500).json({
      message: "Failed to retrieve project"
    });
  }
};

const getUserRoleInProject = async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const userId = req.user.id;

    if (!projectId || !userId) {
      return res.status(400).json({
        message: "projectId & userId required"
      });
    }

    const roleRecord = await ProjectTeam.findOne({
      where: { projectId, userId },
      attributes: ["projectRole", "role", "category"],
    });

    if (!roleRecord) {
      return res.status(404).json({
        projectRole: null,
        role: null,
        category: null
      });
    }

    return res.status(200).json({
      projectRole: roleRecord.projectRole, // 🔥 authority
      role: roleRecord.role,               // 🔥 functional role
      category: roleRecord.category        // 🔥 grouping
    });

  } catch (err) {
    console.error("GET USER ROLE FAILED:", err);
    return res.status(500).json({
      message: "Role fetch failed"
    });
  }
};

const axios = require("axios");

const getallprojectmembers = async (req, res) => {
  try {
    const projectId = req.params.projectId;
    const userId = req.user?.id;

    /* ===============================
       AUTH CHECK
    ================================ */

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    /* ===============================
       PROJECT VALIDATION
    ================================ */

    const project = await ProjReg.findByPk(projectId);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    /* ===============================
       ACCESS CONTROL (IMPORTANT 🔥)
    ================================ */

    const isMember = await ProjectTeam.findOne({
      where: { projectId, userId }
    });

    if (!isMember) {
      return res.status(403).json({ message: "Access denied" });
    }

    /* ===============================
       FETCH MEMBERS (UPDATED 🔥)
    ================================ */

    const members = await ProjectTeam.findAll({
      where: { projectId },
      attributes: ["userId", "projectRole", "role", "category"],
      raw: true,
    });

    /* ===============================
       ENRICH WITH IAM DATA
    ================================ */

    const enriched = await Promise.all(
      members.map(async (m) => {
        try {
          const iamRes = await axios.get(
            `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${m.userId}`,
            { headers: { Authorization: req.headers.authorization } }
          );

          const profile = iamRes.data.user || iamRes.data.data || iamRes.data;

          const fullName =
            profile?.Firstname && profile?.lastname
              ? `${profile.Firstname} ${profile.lastname}`
              : profile?.username || `User-${m.userId.substring(0, 4)}`;

          return {
            id: m.userId,

            // 🔥 NEW STRUCTURE
            projectRole: m.projectRole,
            role: m.role,
            category: m.category,

            name: fullName,
            email: profile?.username || "",
          };

        } catch (err) {
          return {
            id: m.userId,
            projectRole: m.projectRole,
            role: m.role,
            category: m.category,
            name: `User-${m.userId.substring(0, 4)}`,
            email: "",
          };
        }
      })
    );

    return res.status(200).json({ data: enriched });

  } catch (err) {
    console.error("🔥 GET MEMBERS ERROR:", err);
    return res.status(500).json({
      message: "Failed to retrieve members"
    });
  }
};

const { fn, col } = require("sequelize");

const getProjectInfoCard = async (req, res) => {
  try {
    const { projectId } = req.params;

    // 1️⃣ Find charter
    const charter = await ProjectCharter.findOne({ where: { projectId } });

    if (!charter || !charter.activeVersionId) {
      return res.status(404).json({ message: "Active charter not found" });
    }

    // 2️⃣ Get active version
    const version = await ProjectVersion.findByPk(
      charter.activeVersionId
    );

    if (!version) {
      return res.status(404).json({ message: "Active version not found" });
    }

    // 3️⃣ CSF Aggregation
    const csfStats = await CSF.findAll({
      where: { charterVersionId: version.id },
      attributes: [
        [fn("COUNT", col("id")), "totalCSFs"],
        [fn("SUM", col("projectedBudget")), "totalBudget"]
      ],
      raw: true
    });

    const totalCSFs = parseInt(csfStats[0]?.totalCSFs || 0);
    const totalBudget = parseFloat(csfStats[0]?.totalBudget || 0);

    // 4️⃣ Team count
    const teamCount = await ProjectTeam.count({
      where: { projectId }
    });

    // 5️⃣ Date logic (UPDATED)
    const startDate = version.projectstart || null;
    const endDate = version.projectend || null;

    let duration = null;

    if (startDate && endDate) {
      duration = Math.ceil(
        (new Date(endDate) - new Date(startDate)) /
        (1000 * 60 * 60 * 24)
      );
    }

    return res.json({
      start: startDate,
      end: endDate,
      duration: duration ? `${duration} days` : null,
      budget: totalBudget,
      csfs: totalCSFs,
      team: teamCount
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

const getProjectMeta = async (req, res) => {
  try {
    const projectId = req.params.projectId;

    const project = await ProjReg.findByPk(projectId, {
      attributes: ["id", "projectTitle"],
      include: [
        {
          model: NicCode,
          as: "industry", // 🔥 matches your association
          attributes: ["code", "description"],
        },
      ],
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    return res.status(200).json({
      data: {
        projectId: project.id,
        projectName: project.projectTitle,

        // 🔥 THIS is the correct mapping
        industry:
          project.industry?.description || project.nicCode || null,
      },
    });

  } catch (err) {
    console.error("❌ GET PROJECT META FAILED:", err);
    return res.status(500).json({
      message: "Failed to fetch project metadata",
    });
  }
};

module.exports = { createProjectRegistration, getMyProjects, getProjectById, 
  getUserRoleInProject, getallprojectmembers, getProjectInfoCard, getNicCodes,
getProjectMeta };