const axios = require("axios");
const project_requests = require("../models/projectRequest");

// ================= SEND INVITE =================
const sendInviteByUsername = async (req, res) => {
  try {
    const { projectId, username, message } = req.body;

    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const senderId = req.user.id;

    if (!projectId || !username) {
      return res.status(400).json({
        message: "projectId and username are required",
      });
    }

    const iamResponse = await axios.get(
      `${process.env.IAM_BASE_URL}/api/teamsprofile/users/search`,
      {
        params: { username },
        headers: { Authorization: req.headers.authorization },
      }
    );

    const users = iamResponse.data.users || [];

    if (!Array.isArray(users) || users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const matchedUser =
      users.find(u => u.username === username) || users[0];

    const receiverId = matchedUser.id;

    if (receiverId === senderId) {
      return res.status(400).json({ message: "You cannot invite yourself" });
    }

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
    console.error("Send invite error:", error.response?.data || error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// ================= GET SENT INVITES =================
const getSentProjectRequests = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const senderId = req.user.id;

    const requests = await project_requests.findAll({
      where: { senderId },
      order: [["createdAt", "DESC"]],
    });

    /* ===============================
       ENRICH WITH IAM PROFILE SAFELY
    =============================== */

    const enriched = await Promise.all(
      requests.map(async (r) => {
        let profile = null;

        try {
          const iamResponse = await axios.get(
            `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${r.receiverId}`,
            {
              headers: { Authorization: req.headers.authorization },
              timeout: 3000, // ⏱ prevents hanging if IAM slow
            }
          );

          profile = iamResponse.data;
        } catch (err) {
          console.error(
            `IAM fetch failed for receiverId=${r.receiverId}:`,
            err.response?.status || err.message
          );
        }

        return {
          ...r.toJSON(),
          profile,
        };
      })
    );

    return res.status(200).json({ requests: enriched });

  } catch (error) {
    console.error("Error fetching sent requests:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
module.exports = {
  sendInviteByUsername,
  getSentProjectRequests,
};
