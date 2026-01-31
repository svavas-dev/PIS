const axios = require("axios");
const project_requests = require("../models/projectRequest");

const sendInviteByUsername = async (req, res) => {
  try {
    const { projectId, username, message } = req.body;
    const senderId = req.user.id;

    // 1️⃣ Call IAM to search user by username
    const iamResponse = await axios.get(
      `${process.env.IAM_BASE_URL}/api/teamsprofile/users/search`,
      {
        params: { username },
        headers: {
          Authorization: req.headers.authorization, // forward JWT
        },
      }
    );

    const users = iamResponse.data.users;

    if (!users || users.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Pick exact match if available
    const matchedUser =
      users.find(u => u.username === username) || users[0];

    const receiverId = matchedUser.id;

    // 2️⃣ Prevent self-invite
    if (receiverId === senderId) {
      return res.status(400).json({
        message: "You cannot invite yourself",
      });
    }

    // 3️⃣ Create project request in PIS
    const request = await project_requests.create({
      projectId,
      senderId,
      receiverId,
      type: "INVITE",
      message,
      status: "PENDING",
    });

    return res.status(201).json({
      message: "Invitation sent successfully",
      request,
    });

  } catch (error) {
    console.error("Send invite error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
const iamService = require("../services/iam.services");

const getSentProjectRequests = async (req, res) => {
  try {
    const senderId = req.user.id;

    const requests = await project_requests.findAll({
      where: { senderId },
      order: [["createdAt", "DESC"]],
    });

    const enriched = await Promise.all(
      requests.map(async (r) => {
        const profile = await iamService.getUserProfile(
          r.receiverId,
          req.headers.authorization
        );

        return { ...r.toJSON(), profile };
      })
    );

    res.status(200).json({ requests: enriched });
  } catch (error) {
    console.error("Error fetching sent requests:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

module.exports = { sendInviteByUsername
, getSentProjectRequests
 };
