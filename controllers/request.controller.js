const project_requests = require("../models/projectRequest");
const { ProjReg, ProjectTeam } = require("../models");

const ProjectRequest = require("../models/projectRequest");
 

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
          model: ProjectTeam,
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
    const { projectId, message } = req.body;
    const senderId = req.user.id;

    if (!projectId) {
      return res.status(400).json({
        message: "projectId is required",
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

    /* 🔥 PREVENT DUPLICATE REQUEST */
    const existing = await ProjectRequest.findOne({
      where: {
        projectId,
        senderId,
        status: "PENDING",
      },
    });

    if (existing) {
      return res.status(400).json({
        message: "You already have a pending request",
      });
    }

    const request = await ProjectRequest.create({
      senderId,
      receiverId,
      projectId,
      type: "JOIN",

      // 🔥 NO ROLE HERE
      role: null,
      category: null,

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

const axios = require("axios");
const { resolveUserNames } = require("../utils/userResolver");

const getProjectRequests = async (req, res) => {
  try {
    const userId = req.user.id;
    const token = req.headers.authorization;

    let requests = await project_requests.findAll({
      where: {
        receiverId: userId,
        status: "PENDING",
      },

      order: [["createdAt", "DESC"]],

      raw: true,
    });

    // Preserve original sender UUID
    requests = requests.map((request) => ({
      ...request,
      senderUserId: request.senderId,
    }));

    // Mutates senderId -> resolved username
    requests = await resolveUserNames(
      requests,
      ["senderId"],
      token
    );

    // Fetch sender profiles
    await Promise.all(
      requests.map(async (request) => {
        try {
          console.log(
            "🌐 IAM URL:",
            `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${request.senderUserId}`
          );

          const response = await axios.get(
            `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${request.senderUserId}`,
            {
              headers: {
                Authorization: token,
              },
            }
          );

          console.log("✅ IAM PROFILE RESPONSE RECEIVED");

          const profile =
            response.data?.data ||
            response.data ||
            {};

          request.senderProfile = {
            ...profile,

            fullName: [
              profile.Firstname,
              profile.middlename,
              profile.lastname,
            ]
              .filter(Boolean)
              .join(" "),

            bio: profile.about || "",

            skills: profile.skills || [],

            github:
              profile.links?.github ||
              profile.github ||
              "",

            portfolio:
              profile.links?.portfolio ||
              profile.website ||
              "",

            education: [
              profile.course,
              profile.branch,
              profile.institute,
            ]
              .filter(Boolean)
              .join(" • "),
          };

        } catch (err) {
          console.error(
            "❌ Failed to fetch sender profile:",
            err.message
          );

          request.senderProfile = null;
        }
      })
    );

    console.log(
      "RESOLVED REQUESTS:",
      JSON.stringify(requests, null, 2)
    );

    return res.status(200).json({
      requests,
    });

  } catch (error) {

    console.error(
      "Error fetching project requests:",
      error
    );

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

const respondToProjectRequest = async (req, res) => {
  try {
    console.log("\n================ RESPOND TO PROJECT REQUEST ================");

    console.log("👤 User:", req.user?.id);
    console.log("📦 Body:", req.body);

    const { requestId, action, role } = req.body;
    const userId = req.user.id;

    if (!["ACCEPTED", "REJECTED"].includes(action)) {
      return res.status(400).json({
        message: "Invalid action",
      });
    }

    const request = await project_requests.findOne({
      where: {
        id: requestId,
        receiverId: userId,
      },
    });

    console.log(
      "📨 Request:",
      request ? request.toJSON() : null
    );

    if (!request) {
      return res.status(404).json({
        message: "Request not found",
      });
    }

    if (request.status !== "PENDING") {
      return res.status(400).json({
        message: "Already processed",
      });
    }

    /* =====================================================
       ACCEPT
    ===================================================== */

    if (action === "ACCEPTED") {

      const project = await ProjReg.findByPk(request.projectId);

      if (!project) {
        return res.status(404).json({
          message: "Project not found",
        });
      }

      const roleRequired = [
        "PoC",
        "Prototype",
        "Pilot",
        "Deployment",
      ].includes(project.projectPhase);

      let finalRole = null;
      let finalCategory = "TEAM";

      /* ==========================================
         JOIN REQUEST
      ========================================== */

      if (request.type === "JOIN") {

        if (roleRequired && !role) {
          return res.status(400).json({
            message:
              "A functional role is required once the project reaches the PoC phase.",
          });
        }

        finalRole = role || null;

        if (finalRole) {

          const mentorshipRoles = [
            "Industry Mentor",
            "Functional Mentor",
          ];

          finalCategory = mentorshipRoles.includes(finalRole)
            ? "MENTORSHIP_AND_ADVISORY"
            : "TEAM";
        }

      }

      /* ==========================================
         INVITE
      ========================================== */

      else if (request.type === "INVITE") {

        finalRole = request.role;
        finalCategory = request.category || "TEAM";

      }

      const userToAdd =
        request.type === "JOIN"
          ? request.senderId
          : request.receiverId;

      console.log("👤 User To Add:", userToAdd);
      console.log("🏷 Final Role:", finalRole);
      console.log("🏷 Final Category:", finalCategory);

      const existingMember = await ProjectTeam.findOne({
        where: {
          projectId: request.projectId,
          userId: userToAdd,
        },
      });

      if (existingMember) {
        return res.status(400).json({
          message: "User is already part of the team",
        });
      }

      const projectRole =
        finalCategory === "MENTORSHIP_AND_ADVISORY"
          ? "MEMBER"
          : "MEMBER";

      const created = await ProjectTeam.create({

        projectId: request.projectId,

        userId: userToAdd,

        projectRole,

        role: finalRole,

        category: finalCategory,

      });

      console.log(
        "✅ Team Member Created:",
        created.toJSON()
      );
    }

    request.status = action;

    await request.save();

    console.log("✅ Request Updated");

    console.log("=====================================================\n");

    return res.status(200).json({
      message: `${request.type} request ${action.toLowerCase()} successfully`,
    });

  } catch (error) {

    console.error("\n❌ RESPOND PROJECT REQUEST ERROR");
    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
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

const getReceivedInvites = async (req, res) => {
  try {

    if (!req.user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const invites =
      await project_requests.findAll({
        where: {
          receiverId: req.user.id,
          type: "INVITE",
          status: "PENDING",
        },
        order: [["createdAt", "DESC"]],
      });

    return res.status(200).json({
      invites,
    });

  } catch (error) {

    console.error(
      "Get invites error:",
      error
    );

    return res.status(500).json({
      message:
        "Internal server error",
    });
  }
};

const respondToInvite = async (req, res) => {
  try {

    console.log("\n================ RESPOND TO INVITE ================");

    if (!req.user) {
      console.log("❌ Unauthorized request");
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    console.log("✅ User:", req.user.id);
    console.log("📦 Request Body:", req.body);

    const {
      inviteId,
      action,
    } = req.body;

    /* ==============================
       VALIDATION
    ============================== */

    if (!["ACCEPTED", "REJECTED"].includes(action)) {

      console.log("❌ Invalid action:", action);

      return res.status(400).json({
        message: "Invalid action",
      });
    }

    /* ==============================
       FETCH INVITE
    ============================== */

    const invite = await project_requests.findOne({
      where: {
        id: inviteId,
        receiverId: req.user.id,
        type: "INVITE",
        status: "PENDING",
      },
    });

    console.log("📨 Invite Found:", invite ? invite.toJSON() : null);

    if (!invite) {

      console.log("❌ Invite not found");

      return res.status(404).json({
        message: "Invite not found",
      });
    }

    /* ==============================
       ACCEPT
    ============================== */

    if (action === "ACCEPTED") {

      console.log("✅ Processing ACCEPT request...");

      const existingMember = await ProjectTeam.findOne({
        where: {
          projectId: invite.projectId,
          userId: req.user.id,
        },
      });

      console.log(
        "👤 Existing Member:",
        existingMember ? existingMember.toJSON() : null
      );

      if (existingMember) {

        console.log("❌ User already part of project");

        return res.status(400).json({
          message: "Already part of project",
        });
      }

      console.log("➕ Creating ProjectTeam entry...");

      const createdMember = await ProjectTeam.create({
        projectId: invite.projectId,

        userId: req.user.id,

        // Permission role
        projectRole: "MEMBER",

        // Nullable until charter defines responsibilities
        role: invite.role || null,

        category: invite.category,

      });

      console.log(
        "✅ ProjectTeam Created:",
        createdMember.toJSON()
      );
    }

    /* ==============================
       UPDATE INVITE STATUS
    ============================== */

    console.log("🔄 Updating invite status to:", action);

    invite.status = action;

    await invite.save();

    console.log("✅ Invite updated successfully");

    console.log("===================================================\n");

    return res.status(200).json({
      message: `Invite ${action.toLowerCase()} successfully`,
    });

  } catch (error) {

    console.error("\n❌ RESPOND INVITE ERROR");

    console.error("Message:", error.message);

    console.error("Name:", error.name);

    if (error.parent) {
      console.error("SQL Message:", error.parent.sqlMessage);
      console.error("SQL Code:", error.parent.code);
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

module.exports = {
  searchprojects,
  sendProjectRequest,
  getProjectRequests,
  respondToProjectRequest,
  viewProjectRequests,
  getReceivedInvites,
  respondToInvite
};