const project_requests = require("../models/projectRequest");
const ProjReg = require("../models/proj_reg");
const projectTeam = require("../models/project_team");
const  ProjectRequest  = require("../models/projectRequest");

const { Op } = require("sequelize");



const searchprojects = async (req, res) => {
  try {
    const { q } = req.query;
    const userId = req.user.id;

    if (!q) {
      return res.status(400).json({ message: "Search query required" });
    }

    const projects = await ProjReg.findAll({
      where: {
        // 🔴 Exclude projects where user is leader
        ProjectLeaderId: {
          [Op.ne]: userId,
        },

        // 🔍 Search condition
        [Op.or]: [
          {
            projectTitle: {
              [Op.like]: `%${q}%`,
            },
          },
          {
            Teamname: {
              [Op.like]: `%${q}%`,
            },
          },
        ],
      },
      include: [
        {
          model: projectTeam,
          as: "teamMembers",
          required: false, // LEFT JOIN
          where: {
            // 🔴 Exclude projects where user is already a member
            userId: {
              [Op.ne]: userId,
            },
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

const sendProjectRequest = async (req, res) => {
  try {
    const { projectId, message } = req.body;

    if (!projectId) {
      return res.status(400).json({ message: "projectId is required" });
    }

    // 1️⃣ Get logged-in user (sender)
    const senderId = req.user.id;

    // 2️⃣ Find project to get leader (receiver)
    const project = await ProjReg.findByPk(projectId);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const receiverId = project.ProjectLeaderId;

    // 3️⃣ Prevent self-request
    if (receiverId === senderId) {
      return res.status(400).json({ message: "You cannot request your own project" });
    }

    // 4️⃣ Create request (ALL required fields)
    const request = await ProjectRequest.create({
      senderId,
      receiverId,
      projectId,
      type: "JOIN", // ✅ REQUIRED
      message: message || null,
      status: "PENDING",
    });

    return res.status(201).json({ request });
  } catch (error) {
    console.error("Error sending project request:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};


const getProjectRequests = async (req, res) => {
    try {
        const userId = req.user.id;
        const requests = await project_requests.findAll({
            where: { receiverId: userId, status: "PENDING" },
        });
        res.status(200).json({ requests });
    } catch (error) {
        console.error("Error fetching project requests:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const respondToProjectRequest = async (req, res) => {
  try {
    const { requestId, action } = req.body;
    const userId = req.user.id;

    console.log("RESPOND BODY:", req.body);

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

    // ⭐ ONLY when ACCEPTED
    if (action === "ACCEPTED") {
      const existingMember = await projectTeam.findOne({
        where: {
          projectId: request.projectId,
          userId: request.senderId,   // ✅ CORRECT USER
        },
      });

      if (!existingMember) {
        await projectTeam.create({
          projectId: request.projectId,
          userId: request.senderId,   // ✅ PERSON WHO JOINED
          role: "TEAM_MEMBER",
        });
        console.log("✅ Applicant added to project_team");
      } else {
        console.log("⚠️ Already a team member");
      }
    }

    request.status = action;
    await request.save();

    return res.status(200).json({
      message: `Request ${action.toLowerCase()} successfully`,
    });

  } catch (error) {
    console.error("Respond request error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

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
  viewProjectRequests
};

