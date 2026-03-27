const axios = require("axios");
const crypto = require("crypto");
const project_requests = require("../models/projectRequest");

/* =========================================================
   ================= SEND INVITE ============================
   Supports:
   - Internal (username)
   - External (email + magic link)
========================================================= */

const sendInvite = async (req, res) => {
  try {
    const {
      projectId,
      username,   // for internal
      email,      // for external
      role,
      category,
      message,
    } = req.body;

    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const senderId = req.user.id;

    /* ===============================
       VALIDATION
    ================================ */

    if (!projectId || !role || !category) {
      return res.status(400).json({
        message: "projectId, role, category are required",
      });
    }

    if (!username && !email) {
      return res.status(400).json({
        message: "Either username or email is required",
      });
    }

    /* =====================================================
       ================= INTERNAL INVITE ====================
    ===================================================== */

    if (username) {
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
        users.find((u) => u.username === username) || users[0];

      const receiverId = matchedUser.id;

      if (receiverId === senderId) {
        return res.status(400).json({
          message: "You cannot invite yourself",
        });
      }

      /* 🔥 PREVENT DUPLICATES */
      const existing = await project_requests.findOne({
        where: {
          projectId,
          receiverId,
          status: "PENDING",
        },
      });

      if (existing) {
        return res.status(400).json({
          message: "User already has a pending invite",
        });
      }

      const request = await project_requests.create({
        projectId,
        senderId,
        receiverId,
        type: "INVITE",

        // 🔥 NEW FIELDS
        role,
        category,
        isExternal: false,

        message,
        status: "PENDING",
      });

      return res.status(201).json({
        message: "Invitation sent successfully",
        request,
      });
    }

    /* =====================================================
       ================= EXTERNAL INVITE ====================
    ===================================================== */

    if (email) {
      /* 🔥 PREVENT DUPLICATES */
      const existing = await project_requests.findOne({
        where: {
          projectId,
          email,
          status: "PENDING",
        },
      });

      if (existing) {
        return res.status(400).json({
          message: "Invite already sent to this email",
        });
      }

      /* 🔐 GENERATE MAGIC TOKEN */
      const token = crypto.randomBytes(32).toString("hex");

      const request = await project_requests.create({
        projectId,
        senderId,
        email,
        type: "INVITE",

        role,
        category,
        isExternal: true,

        magicToken: token,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24), // 24 hrs

        message,
        status: "PENDING",
      });

      /* ===============================
         TODO: SEND EMAIL HERE
      ================================ */

      const link = `${process.env.FRONTEND_URL}/accept-invite?token=${token}`;

      console.log("📩 Magic Link:", link);

      return res.status(201).json({
        message: "External invitation sent",
        request,
        magicLink: link, // remove in production
      });
    }

  } catch (error) {
    console.error(
      "Send invite error:",
      error.response?.data || error.message
    );
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

/* =========================================================
   ================= GET SENT INVITES =======================
========================================================= */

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
       ENRICH WITH IAM PROFILE
    ================================ */

    const enriched = await Promise.all(
      requests.map(async (r) => {
        let profile = null;

        // only fetch IAM if internal user
        if (!r.isExternal && r.receiverId) {
          try {
            const iamResponse = await axios.get(
              `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${r.receiverId}`,
              {
                headers: { Authorization: req.headers.authorization },
                timeout: 3000,
              }
            );

            profile =
              iamResponse.data.user ||
              iamResponse.data.data ||
              iamResponse.data;
          } catch (err) {
            console.error(
              `IAM fetch failed for receiverId=${r.receiverId}:`,
              err.response?.status || err.message
            );
          }
        }

        return {
          ...r.toJSON(),

          // 🔥 expose structured role
          roleData: {
            role: r.role,
            category: r.category,
          },

          profile, // only for internal
        };
      })
    );

    return res.status(200).json({ requests: enriched });

  } catch (error) {
    console.error("Error fetching sent requests:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

module.exports = {
  sendInvite,
  getSentProjectRequests,
};