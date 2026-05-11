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
    const { requestId, action, role, category } = req.body;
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
       ACCEPT LOGIC
    ===================================================== */

    if (action === "ACCEPTED") {

      // 🔥 Enforce role assignment
      if (!role || !category) {
        return res.status(400).json({
          message: "Role and category are required to accept request",
        });
      }

      // 🔥 Decide which user to add
      const userToAdd =
        request.type === "JOIN"
          ? request.senderId
          : request.receiverId;

      // 🔥 Prevent duplicate members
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

      // 🔥 OPTIONAL: simple role capacity check (no separate table)
      const MAX_PER_ROLE = 3; // you can change or remove

      const existingCount = await ProjectTeam.count({
        where: {
          projectId: request.projectId,
          role: role,
        },
      });

      if (existingCount >= MAX_PER_ROLE) {
        return res.status(400).json({
          message: "Role capacity reached",
        });
      }

      // 🔥 Add to team
    const mentorshipRoles = [
  "Industry Mentor",
  "Functional Mentor",
];

const finalProjectRole = mentorshipRoles.includes(role)
  ? "MENTOR"
  : "MEMBER";

/* =====================================================
   AUTO CATEGORY MAPPING
===================================================== */

const finalCategory = mentorshipRoles.includes(role)
  ? "MENTORSHIP_AND_ADVISORY"
  : "TEAM";

/* =====================================================
   ADD MEMBER
===================================================== */

await ProjectTeam.create({
  projectId: request.projectId,
  userId: userToAdd,

  // 🔥 authority
  projectRole: finalProjectRole,

  // 🔥 functional role
  role,

  // 🔥 grouping
  category: finalCategory,
});


      console.log("✅ User added with role:", role);
    }

    // 🔥 Update request status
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

    if (!req.user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const {
      inviteId,
      action,
    } = req.body;

    if (
      !["ACCEPTED", "REJECTED"]
        .includes(action)
    ) {
      return res.status(400).json({
        message: "Invalid action",
      });
    }

    const invite =
      await project_requests.findOne({
        where: {
          id: inviteId,
          receiverId: req.user.id,
          type: "INVITE",
          status: "PENDING",
        },
      });

    if (!invite) {
      return res.status(404).json({
        message: "Invite not found",
      });
    }

    // ==============================
    // ACCEPT
    // ==============================

    if (action === "ACCEPTED") {

      const existingMember =
        await ProjectTeam.findOne({
          where: {
            projectId:
              invite.projectId,

            userId:
              req.user.id,
          },
        });

      if (existingMember) {

        return res.status(400).json({
          message:
            "Already part of project",
        });
      }

      const mentorshipRoles = [
        "Industry Mentor",
        "Functional Mentor",
      ];

      const finalProjectRole =
        mentorshipRoles.includes(
          invite.role
        )
          ? "MENTOR"
          : "MEMBER";

      await ProjectTeam.create({
        projectId:
          invite.projectId,

        userId:
          req.user.id,

        projectRole:
          finalProjectRole,

        role:
          invite.role,

        category:
          invite.category,
      });
    }

    invite.status = action;

    await invite.save();

    return res.status(200).json({
      message:
        `Invite ${action.toLowerCase()} successfully`,
    });

  } catch (error) {

    console.error(
      "Respond invite error:",
      error
    );

    return res.status(500).json({
      message:
        "Internal server error",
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