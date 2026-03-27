const project_requests = require("../models/projectRequest");
const ProjReg = require("../models/proj_reg");
const { projectTeam, projectRole } = require("../models/project_team");
const ProjectRequest = require("../models/projectRequest");
 // 🔥 NEW

const { Op } = require("sequelize");

/* =========================================================
   ================= SEARCH PROJECTS ========================
========================================================= */

const searchprojects = async (req, res) => {
  try {
    const { q } = req.query;
    const userId = req.user.id;

    if (!q) {
      return res.status(400).json({ message: "Search query required" });
    }

    const projects = await ProjReg.findAll({
      where: {
        ProjectLeaderId: { [Op.ne]: userId },
        [Op.or]: [
          { projectTitle: { [Op.like]: `%${q}%` } },
          { Teamname: { [Op.like]: `%${q}%` } },
        ],
      },
      include: [
        {
          model: projectTeam,
          as: "teamMembers",
          required: false,
          where: {
            userId: { [Op.ne]: userId },
          },
        },
      ],
    });

    return res.status(200).json({ projects });
  } catch (error) {
    console.error("Error searching projects:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

/* =========================================================
   ================= APPLY TO ROLE ==========================
========================================================= */

const sendProjectRequest = async (req, res) => {
  try {
    const { projectId, role, category, message } = req.body;
    const senderId = req.user.id;

    if (!projectId || !role || !category) {
      return res.status(400).json({
        message: "projectId, role and category are required",
      });
    }

    const project = await ProjReg.findByPk(projectId);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const receiverId = project.ProjectLeaderId;

    if (receiverId === senderId) {
      return res.status(400).json({
        message: "You cannot request your own project",
      });
    }

    /* 🔥 VALIDATE ROLE EXISTS (VACANCY SYSTEM) */
    const roleExists = await ProjectRole.findOne({
      where: {
        projectId,
        roleName: role,
        category,
        isOpen: true,
      },
    });

    if (!roleExists) {
      return res.status(400).json({
        message: "This role is not available for application",
      });
    }

    /* 🔥 PREVENT DUPLICATE REQUEST */
    const existing = await ProjectRequest.findOne({
      where: {
        projectId,
        senderId,
        role,
        status: "PENDING",
      },
    });

    if (existing) {
      return res.status(400).json({
        message: "You already applied for this role",
      });
    }

    const request = await ProjectRequest.create({
      senderId,
      receiverId,
      projectId,
      type: "JOIN",

      // 🔥 NEW ROLE SYSTEM
      role,
      category,

      message: message || null,
      status: "PENDING",
    });

    return res.status(201).json({ request });

  } catch (error) {
    console.error("Error sending project request:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

/* =========================================================
   ================= GET RECEIVED REQUESTS ==================
========================================================= */

const getProjectRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const requests = await project_requests.findAll({
      where: { receiverId: userId, status: "PENDING" },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Error fetching project requests:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

/* =========================================================
   ================= RESPOND TO REQUEST =====================
========================================================= */

const respondToProjectRequest = async (req, res) => {
  try {
    const { requestId, action } = req.body;
    const userId = req.user.id;

    if (!["ACCEPTED", "REJECTED"].includes(action)) {
      return res.status(400).json({ message: "Invalid action" });
    }

    const request = await project_requests.findOne({
      where: { id: requestId, receiverId: userId },
    });

    if (!request) {
      return res.status(404).json({ message: "Request not found" });
    }

    if (request.status !== "PENDING") {
      return res.status(400).json({ message: "Already processed" });
    }

    /* =====================================================
       ACCEPT LOGIC (TYPE-AWARE 🔥)
    ===================================================== */

    if (action === "ACCEPTED") {

      let userToAdd;

      /* ===============================
         CASE 1: JOIN REQUEST
         sender → joins project
      ================================ */
      if (request.type === "JOIN") {
        userToAdd = request.senderId;
      }

      /* ===============================
         CASE 2: INVITE
         receiver → joins project
      ================================ */
      else if (request.type === "INVITE") {
        userToAdd = request.receiverId;
      }

      /* ===============================
         SAFETY CHECK
      ================================ */
      const existingMember = await projectTeam.findOne({
        where: {
          projectId: request.projectId,
          userId: userToAdd,
        },
      });

      if (!existingMember) {

        /* ===============================
           ROLE CAPACITY CHECK (optional 🔥)
        ================================ */
        const roleData = await ProjectRole.findOne({
          where: {
            projectId: request.projectId,
            roleName: request.role,
          },
        });

        if (roleData?.maxCount && roleData.currentCount >= roleData.maxCount) {
          return res.status(400).json({
            message: "Role capacity reached",
          });
        }

        /* ===============================
           ADD TO TEAM
        ================================ */
        await projectTeam.create({
          projectId: request.projectId,
          userId: userToAdd,

          projectRole: "MEMBER",
          role: request.role,
          category: request.category,
        });

        /* ===============================
           UPDATE ROLE
        ================================ */
        if (roleData) {
          roleData.currentCount += 1;

          if (roleData.maxCount && roleData.currentCount >= roleData.maxCount) {
            roleData.isOpen = false;
          }

          await roleData.save();
        }

        console.log(
          `✅ ${request.type} accepted → user added with role:`,
          request.role
        );
      }
    }

    /* =====================================================
       FINALIZE REQUEST
    ===================================================== */

    request.status = action;
    await request.save();

    return res.status(200).json({
      message: `${request.type} request ${action.toLowerCase()} successfully`,
    });

  } catch (error) {
    console.error("Respond request error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

/* =========================================================
   ================= VIEW ALL REQUESTS ======================
========================================================= */

const viewProjectRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const requests = await project_requests.findAll({
      where: { receiverId: userId },
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Error fetching project requests:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

module.exports = {
  searchprojects,
  sendProjectRequest,
  getProjectRequests,
  respondToProjectRequest,
  viewProjectRequests,
};