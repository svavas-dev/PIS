const { ProjReg, ProjectTeam } =  require("../models");

const createProjectRegistration = async (req, res) => {
  const transaction = await ProjReg.sequelize.transaction();

  try {
    /* ===============================
       AUTH CONTEXT
    ================================ */
    if (!req.user || !req.user.id) {
      console.error("❌ AUTH ERROR: req.user missing");
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;

    /* ===============================
       REQUEST PAYLOAD
    ================================ */
    const { Teamname, projectTitle, projectCategory } = req.body;

    console.log("📥 CREATE PROJECT PAYLOAD:", {
      Teamname,
      projectTitle,
      projectCategory,
      userId,
    });

    /* ===============================
       PROJECT CREATION
    ================================ */
    const newProject = await ProjReg.create(
      {
        ProjectLeaderId: userId,
        Teamname,
        projectTitle,
        Projectcategory: projectCategory, // ⚠️ DB expects capital P
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      { transaction }
    );

    if (!newProject || !newProject.id) {
      throw new Error("Project creation failed: ID not generated");
    }

    console.log("✅ PROJECT CREATED:", newProject.id);

    /* ===============================
       TEAM LEAD ASSIGNMENT
    ================================ */
    await ProjectTeam.create(
      {
        projectId: newProject.id,
        userId,
        role: "TEAM_LEAD",
      },
      { transaction }
    );

    console.log("✅ TEAM_LEAD ASSIGNED:", userId);

    await transaction.commit();

    /* ===============================
       SUCCESS RESPONSE
    ================================ */
    return res.status(201).json({
      message: "Project registered successfully",
      data: {
        projectId: newProject.id,
        role: "TEAM_LEAD",
      },
    });

  } catch (err) {
    await transaction.rollback();

    /* ===============================
       ERROR LOGGING (CRITICAL)
    ================================ */
    console.error("❌ CREATE PROJECT FAILED");
    console.error("➡️ Error name:", err.name);
    console.error("➡️ Error message:", err.message);

    if (err.parent) {
      console.error("➡️ DB error code:", err.parent.code);
      console.error("➡️ DB error message:", err.parent.sqlMessage);
    }

    return res.status(500).json({
      message: "Failed to create project",
      error: err.message,
    });
  }
};
const { Op } = require("sequelize");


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
          attributes: ["userId"],   // ✅ correct column name
          required: false,
        },
      ],
      distinct: true,
      order: [["createdAt", "DESC"]],
    });

    // 🔥 Format for frontend
    const formattedProjects = projects.map((project) => {
      const p = project.toJSON();

      return {
        id: p.id,
        projectTitle: p.projectTitle,
        Teamname: p.Teamname,
        projectCategory: p.projectCategory ?? "Software", // fallback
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

    // 1. Fetch project
    const project = await ProjReg.findByPk(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    // 2. Determine role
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

    // 3. Access control
  
    // 4. Success response
    return res.status(200).json({
      data: project,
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
    const userId = req.params.userId;       // ✅ UUID STRING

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

    // 🔐 Only leader can view full team
    const project = await ProjReg.findByPk(projectId);
    if (!project || project.ProjectLeaderId !== req.user.id) {
      return res.status(403).json({ message: "Forbidden: Not project leader" });
    }

    // 📌 Get team members from PIS DB
    const members = await ProjectTeam.findAll({
      where: { projectId },
      attributes: ["userId", "role"],
      raw: true,
    });

    // 🔥 ENRICH EACH MEMBER FROM IAM PROFILE SERVICE
    const enriched = await Promise.all(
      members.map(async (m) => {
        try {
          // ✅ Correct endpoint based on your IAM code
          const iamRes = await axios.get(
            `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${m.userId}`,
            {
              headers: { Authorization: req.headers.authorization },
            }
          );

          const profile = iamRes.data;

          const fullName =
            profile?.Firstname && profile?.lastname
              ? `${profile.Firstname} ${profile.lastname}`
              : profile?.username ||
                `User-${m.userId.substring(0, 4)}`;

          return {
            id: m.userId,
            role: m.role,
            name: fullName,
            email: profile?.email || "",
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

module.exports = { createProjectRegistration, getMyProjects, getProjectById, getUserRoleInProject, getallprojectmembers };