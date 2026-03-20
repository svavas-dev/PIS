const { ProjReg, ProjectTeam, ProjectVersion, CSF, ProjectCharter, NicCode } =  require("../models");
const createProjectRegistration = async (req, res) => {
  const transaction = await ProjReg.sequelize.transaction();

  try {

    console.log("📥 RAW BODY:", req.body);
    console.log("👤 AUTH USER:", req.user);

    /* ===============================
       AUTH CHECK
    ================================ */

    if (!req.user || !req.user.id) {
      console.error("❌ AUTH ERROR: req.user missing");
      return res.status(401).json({
        step: "AUTH_CHECK",
        message: "Unauthorized"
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
      projectPhase
    } = req.body;

    console.log("📦 PARSED PAYLOAD:", {
      Teamname,
      projectTitle,
      projectCategory,
      projectPhase,
      userId
    });

    /* ===============================
       BASIC VALIDATION
    ================================ */

    if (!Teamname || !projectTitle || !projectCategory || !projectPhase) {
      console.error("❌ VALIDATION FAILED");

      return res.status(400).json({
        step: "PAYLOAD_VALIDATION",
        message: "Missing required fields",
        received: {
          Teamname,
          projectTitle,
          projectCategory,
          projectPhase
        }
      });
    }

    /* ===============================
       NIC VALIDATION
    ================================ */

    console.log("🔎 Checking NIC:", projectCategory);

    const nic = await NicCode.findOne({
      where: { code: projectCategory }
    });

    console.log("🔎 NIC RESULT:", nic);

    if (!nic) {
      console.error("❌ NIC VALIDATION FAILED");

      return res.status(400).json({
        step: "NIC_VALIDATION",
        message: "Invalid NIC code selected",
        nicCode: projectCategory
      });
    }

    /* ===============================
       PROJECT CREATION
    ================================ */

    console.log("🚀 Creating project...");

    const newProject = await ProjReg.create(
      {
        ProjectLeaderId: userId,
        Teamname,
        projectTitle,
        nicCode: projectCategory,
        projectPhase,
      },
      { transaction }
    );

    console.log("📄 NEW PROJECT:", newProject);

    if (!newProject || !newProject.id) {
      throw new Error("Project creation failed: ID not generated");
    }

    /* ===============================
       TEAM ASSIGNMENT
    ================================ */

    console.log("👥 Creating team record...");

    await ProjectTeam.create(
      {
        projectId: newProject.id,
        userId,
        role: "TEAM_LEAD",
      },
      { transaction }
    );

    console.log("✅ TEAM LEAD ASSIGNED");

    /* ===============================
       COMMIT
    ================================ */

    await transaction.commit();

    console.log("✅ TRANSACTION COMMITTED");

    return res.status(201).json({
      message: "Project registered successfully",
      data: {
        projectId: newProject.id,
        role: "TEAM_LEAD"
      }
    });

  } catch (err) {

    await transaction.rollback();

    console.error("❌ CREATE PROJECT FAILED");
    console.error("➡️ ERROR NAME:", err.name);
    console.error("➡️ ERROR MESSAGE:", err.message);
    console.error("➡️ FULL ERROR:", err);

    if (err.parent) {
      console.error("➡️ DB CODE:", err.parent.code);
      console.error("➡️ DB MESSAGE:", err.parent.sqlMessage);
    }

    return res.status(500).json({
      step: "SERVER_ERROR",
      message: err.message,
      errorName: err.name
    });
  }
};
const { Op } = require("sequelize");


const getNicCodes = async (req, res) => {
  try {
    const { section, division } = req.query;

    console.log("📥 NIC FETCH QUERY:", { section, division });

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

    console.log(`✅ NIC FETCH SUCCESS: ${nicCodes.length} rows`);

    return res.status(200).json({
      count: nicCodes.length,
      data: nicCodes,
    });

  } catch (err) {
    console.error("❌ NIC FETCH ERROR");
    console.error("➡️ Error:", err.message);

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
          attributes: ["userId", "role"],
          required: false,
        },
      ],
    });

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    let role = null;

    if (project.ProjectLeaderId === userId) {
      role = "LEADER";
    } else {
      const isMember = await ProjectTeam.findOne({
        where: { projectId, userId },
      });

      if (isMember) {
        role = "MEMBER";
      }
    }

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
      role,
    });
  } catch (err) {
    console.error("GET PROJECT BY ID FAILED:", err);
    return res.status(500).json({ message: "Failed to retrieve project" });
  }
};

const getUserRoleInProject = async (req, res) => {
  try {
    const projectId = req.params.projectId; // ✅ UUID STRING
    const userId = req.user.id;       // ✅ UUID STRING

    console.log("🔍 ROLE CHECK IN PIS");
    console.log("projectId:", projectId);
    console.log("userId:", userId);

    if (!projectId || !userId) {
      return res.status(400).json({ message: "projectId & userId required" });
    }

    const roleRecord = await ProjectTeam.findOne({
      where: { projectId, userId },
      attributes: ["role"],
    });

    if (!roleRecord) {
      return res.status(404).json({ role: null });
    }

    return res.status(200).json({ role: roleRecord.role });

  } catch (err) {
    console.error("GET USER ROLE FAILED:", err);
    return res.status(500).json({ message: "Role fetch failed" });
  }
};

const axios = require("axios");

const getallprojectmembers = async (req, res) => {
 
  try {
    const projectId = req.params.projectId;

    const project = await ProjReg.findByPk(projectId);
    // if (!project || project.ProjectLeaderId !== req.user.id) {
    //   return res.status(403).json({ message: "Forbidden: Not project leader" });
    // }

    const members = await ProjectTeam.findAll({
      where: { projectId },
      attributes: ["userId", "role"],
      raw: true,
    });
 console.log("PROJECT ID:", projectId);
console.log("DB MEMBERS:", members);

    const enriched = await Promise.all(
      members.map(async (m) => {
        try {
          const iamRes = await axios.get(
            `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${m.userId}`,
            { headers: { Authorization: req.headers.authorization } }
          );

          const profile = iamRes.data.user || iamRes.data.data || iamRes.data;
console.log("IAM FULL RESPONSE:", iamRes.data);

          const fullName =
            profile?.Firstname && profile?.lastname
              ? `${profile.Firstname} ${profile.lastname}`
              : profile?.username || `User-${m.userId.substring(0, 4)}`;

          return {
            id: m.userId,
            role: m.role,
            name: fullName,
          email: profile?.username || "",
   // 🔥 now works
          };
          
        } catch (err) {
          console.log("⚠️ IAM lookup failed for:", m.userId);
          return {
            id: m.userId,
            role: m.role,
            name: `User-${m.userId.substring(0, 4)}`,
            email: "",
          };
        }
      })
    );

    return res.status(200).json({ data: enriched });

  } catch (err) {
    console.error("🔥 GET MEMBERS ERROR:", err);
    return res.status(500).json({ message: "Failed to retrieve members" });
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

module.exports = { createProjectRegistration, getMyProjects, getProjectById, 
  getUserRoleInProject, getallprojectmembers, getProjectInfoCard, getNicCodes };