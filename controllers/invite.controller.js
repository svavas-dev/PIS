const axios = require("axios");
const crypto = require("crypto");
const {
  project_requests,
  ProjReg,
  ProjectTeam,
  ProjectCharter,
  ProjectVersion,
} = require("../models");
const transporter = require("../utils/mailer");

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
      username,
      email,
      role,
      message,

      // Chatroom options
      addToChat,
      channelIds,
    } = req.body;

    /* =====================================================
       AUTHENTICATION
    ===================================================== */

    if (!req.user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const senderId = req.user.id;

    /* =====================================================
       BASIC VALIDATION
    ===================================================== */

    if (!projectId) {
      return res.status(400).json({
        message: "projectId is required",
      });
    }

    if (!username && !email) {
      return res.status(400).json({
        message: "Either username or email is required",
      });
    }

    /* =====================================================
       FETCH PROJECT
    ===================================================== */

    const project = await ProjReg.findByPk(projectId);

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    const projectName =
      project.projectTitle ||
      project.Teamname ||
      "a project";

    /* =====================================================
       SENDER DETAILS
    ===================================================== */

    const senderName =
      req.user.name ||
      req.user.username ||
      req.user.fullName ||
      "A project leader";

    /* =====================================================
       PHASE-AWARE ROLE VALIDATION
    ===================================================== */

    const roleRequiredPhases = [
      "PoC",
      "Prototype",
      "Pilot",
      "Deployment",
    ];

    const roleRequired =
      roleRequiredPhases.includes(
        project.projectPhase
      );

    if (roleRequired && !role) {
      return res.status(400).json({
        message:
          "A functional role is required once the project reaches the PoC phase.",
      });
    }

    /* =====================================================
       AUTO CATEGORY MAPPING
    ===================================================== */

    const mentorshipRoles = [
      "Industry Mentor",
      "Functional Mentor",
    ];

    let finalCategory = "TEAM";

    if (role) {
      finalCategory =
        mentorshipRoles.includes(role)
          ? "MENTORSHIP_AND_ADVISORY"
          : "TEAM";
    }

    /* =====================================================
       CHAT CONFIGURATION VALIDATION
    ===================================================== */

    if (
      addToChat === true &&
      !project.chat_workspace_id
    ) {
      console.warn(
        `⚠️ Project ${projectId} has no Chatroom workspace`
      );

      /*
       * We don't fail the project invitation.
       * The PIS invitation can still be sent.
       */
    }

    const normalizedChannelIds =
      Array.isArray(channelIds)
        ? channelIds
        : [];

    /* =====================================================
       INTERNAL INVITE
       ===================================================== */

    if (username) {

      /* ===================================================
         FIND USER THROUGH IAM
      =================================================== */

      const iamResponse = await axios.get(
        `${process.env.IAM_BASE_URL}/api/teamsprofile/users/search`,
        {
          params: {
            username,
          },

          headers: {
            Authorization:
              req.headers.authorization,
          },
        }
      );

      const users =
        iamResponse.data.users || [];

      if (
        !Array.isArray(users) ||
        users.length === 0
      ) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      const matchedUser =
        users.find(
          (u) =>
            u.username === username
        ) || users[0];

      const receiverId =
        matchedUser.id;

      /* ===================================================
         SELF INVITATION CHECK
      =================================================== */

      if (receiverId === senderId) {
        return res.status(400).json({
          message:
            "You cannot invite yourself",
        });
      }

      /* ===================================================
         PREVENT DUPLICATE INVITES
      =================================================== */

      const existing =
        await project_requests.findOne({
          where: {
            projectId,
            receiverId,
            status: "PENDING",
          },
        });

      if (existing) {
        return res.status(400).json({
          message:
            "User already has a pending invite",
        });
      }

      /* ===================================================
         CREATE PIS INVITATION
      =================================================== */

      const request =
        await project_requests.create({
          projectId,
          senderId,
          receiverId,

          type: "INVITE",

          role: role || null,

          category: finalCategory,

          isExternal: false,

          message,

          status: "PENDING",
        });

      /* ===================================================
         CHATROOM INVITATION
      =================================================== */

      let chatInviteSuccessful = false;

      if (
        addToChat === true &&
        project.chat_workspace_id
      ) {
        try {

          const chatroomBaseUrl =
            process.env.CHATROOM_BASE_URL ||
            "http://localhost:5001";

          const chatUrl =
            `${chatroomBaseUrl}/api/workspaces/` +
            `${project.chat_workspace_id}` +
            `/members/bulk-invite`;

          await axios.post(
            chatUrl,
            {
              userId: receiverId,

              channelIds:
                normalizedChannelIds,

              /*
               * Chatroom role is independent
               * of PIS functional role.
               */
              role: "member",
            },
            {
              headers: {
                Authorization:
                  req.headers.authorization,
              },
            }
          );

          chatInviteSuccessful = true;

          console.log(
            `💬 [PIS CHAT INVITE] User ${receiverId} added to workspace ${project.chat_workspace_id}`
          );

        } catch (chatError) {

          /*
           * IMPORTANT:
           * PIS invitation should NOT fail because
           * Chatroom invitation failed.
           */

          console.warn(
            "⚠️ [PIS CHAT BULK INVITE WARNING]:",
            chatError.response?.data ||
              chatError.message
          );
        }
      }

      /* ===================================================
         RESPONSE
      =================================================== */

      return res.status(201).json({
        message:
          "Invitation sent successfully",

        request,

        chat: {
          requested:
            addToChat === true,

          successful:
            chatInviteSuccessful,

          workspaceId:
            project.chat_workspace_id ||
            null,

          channelIds:
            normalizedChannelIds,
        },
      });
    }

    /* =====================================================
       EXTERNAL INVITE
    ===================================================== */

    if (email) {

      /* ===================================================
         PREVENT DUPLICATE EMAIL INVITES
      =================================================== */

      const existing =
        await project_requests.findOne({
          where: {
            projectId,
            email,
            status: "PENDING",
          },
        });

      if (existing) {
        return res.status(400).json({
          message:
            "Invite already sent to this email",
        });
      }

      /* ===================================================
         GENERATE MAGIC TOKEN
      =================================================== */

      const token =
        crypto
          .randomBytes(32)
          .toString("hex");

      /* ===================================================
         CREATE REQUEST
      =================================================== */

      const request =
        await project_requests.create({
          projectId,
          senderId,
          email,

          type: "INVITE",

          role: role || null,

          category: finalCategory,

          isExternal: true,

          magicToken: token,

          expiresAt:
            new Date(
              Date.now() +
                1000 * 60 * 60 * 24
            ),

          message,

          status: "PENDING",
        });

      /* ===================================================
         FRONTEND ACCEPT URL
      =================================================== */

      const link =
        `${process.env.FRONTEND_URL}` +
        `/accept-invite/${token}`;

      console.log(
        "📩 Magic Link:",
        link
      );

      /* ===================================================
         SEND EMAIL
      =================================================== */

      await transporter.sendMail({
        from: process.env.EMAIL,

        to: email,

        subject:
          `Invitation to join ${projectName}`,

        html: `
          <div style="
            font-family: Arial, sans-serif;
            padding: 24px;
            max-width: 600px;
          ">

            <h2 style="margin-bottom: 20px;">
              Project Invitation
            </h2>

            <p>
              <strong>${senderName}</strong>
              has invited you to join
              <strong>${projectName}</strong>.
            </p>

            ${
              role
                ? `
                  <p>
                    <strong>Assigned Role:</strong>
                    ${role}
                  </p>
                `
                : ""
            }

            ${
              message
                ? `
                  <div style="
                    margin-top: 18px;
                    padding: 14px;
                    background: #f5f5f5;
                    border-radius: 8px;
                  ">
                    ${message}
                  </div>
                `
                : ""
            }

            <div style="margin-top: 28px;">
              <a
                href="${link}"
                style="
                  background: #2563eb;
                  color: white;
                  padding: 12px 18px;
                  border-radius: 8px;
                  text-decoration: none;
                  display: inline-block;
                  font-weight: bold;
                "
              >
                Accept Invitation
              </a>
            </div>

            <p style="
              margin-top: 24px;
              color: #666;
              font-size: 14px;
            ">
              This invitation expires in 24 hours.
            </p>

          </div>
        `,
      });

      /* ===================================================
         EXTERNAL INVITE RESPONSE
      =================================================== */

      return res.status(201).json({
        message:
          "External invitation sent successfully",

        request,

        /*
         * Chat invitation is intentionally not attempted
         * here because an external email invite does not
         * yet have an IAM user ID.
         */
        chat: {
          requested: false,
          successful: false,
          workspaceId:
            project.chat_workspace_id ||
            null,
        },
      });
    }

  } catch (error) {

    console.error(
      "Send invite error:",
      error.response?.data ||
        error.message
    );

    return res.status(500).json({
      message:
        "Internal server error",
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
const getInviteInfo = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        message: "Invite token is required",
      });
    }

    /* =====================================================
       FIND INVITE
    ===================================================== */

    const invite = await project_requests.findOne({
      where: {
        magicToken: token,
        type: "INVITE",
        status: "PENDING",
      },
    });

    if (!invite) {
      return res.status(404).json({
        valid: false,
        message: "Invalid invitation",
      });
    }

    /* =====================================================
       CHECK EXPIRY
    ===================================================== */

    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      return res.status(400).json({
        valid: false,
        message: "Invitation expired",
      });
    }

    /* =====================================================
       FETCH PROJECT
    ===================================================== */

    const project = await ProjReg.findByPk(invite.projectId);

    if (!project) {
      return res.status(404).json({
        valid: false,
        message: "Project not found",
      });
    }

    /* =====================================================
       RESPONSE
    ===================================================== */

    return res.status(200).json({
      valid: true,

      invite: {
        id: invite.id,

        email: invite.email,

        role: invite.role,

        category: invite.category,

        message: invite.message,

        expiresAt: invite.expiresAt,

        isExternal: invite.isExternal,

        project: {
          id: project.id,
          title: project.projectTitle || project.Teamname,
        },

        inviter: {
          id: invite.senderId,
          name: "Project Leader",
        },

        // frontend can decide later
        existingUser: false,
      },
    });
  } catch (error) {
    console.error(
      "Get invite info error:",
      error.response?.data || error.message,
    );

    return res.status(500).json({
      message: "Internal server error",
    });
  }
  
};
const sequelize = require("../config/db");

const acceptExternalInvite = async (req, res) => {
  let transaction;

  try {

    if (!req.user) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        message: "Invite token is required",
      });
    }

    /* =====================================================
       FIND INVITE
    ===================================================== */

    const invite = await project_requests.findOne({
      where: {
        magicToken: token,
        type: "INVITE",
        isExternal: true,
        status: "PENDING",
      },
    });

    if (!invite) {
      return res.status(404).json({
        message: "Invalid invitation",
      });
    }

    /* =====================================================
       CHECK EXPIRY
    ===================================================== */

    if (
      invite.expiresAt &&
      new Date(invite.expiresAt) < new Date()
    ) {
      return res.status(400).json({
        message: "Invitation expired",
      });
    }

    /* =====================================================
       VALIDATE PROJECT
    ===================================================== */

    const project = await ProjReg.findByPk(
      invite.projectId
    );

    if (!project) {
      return res.status(404).json({
        message: "Project no longer exists",
      });
    }

    /* =====================================================
       VALIDATE EMAIL MATCH
    ===================================================== */

    const userEmail =
      req.user.email?.toLowerCase()?.trim();

    const inviteEmail =
      invite.email?.toLowerCase()?.trim();

    if (userEmail !== inviteEmail) {
      return res.status(403).json({
        message:
          "This invitation belongs to another email address",
      });
    }

    /* =====================================================
       START TRANSACTION
    ===================================================== */

    transaction =
      await sequelize.transaction();

    /* =====================================================
       CHECK MEMBERSHIP
    ===================================================== */

    const existingMembership =
      await ProjectTeam.findOne({
        where: {
          projectId: invite.projectId,
          userId: req.user.id,
        },
        transaction,
      });

    /* =====================================================
       CREATE MEMBERSHIP IF NEEDED
    ===================================================== */

    if (!existingMembership) {

      const isMentorInvite =
        invite.category ===
        "MENTORSHIP_AND_ADVISORY";

      let isFirstMentor = false;

      if (isMentorInvite) {

        const mentorCount =
          await ProjectTeam.count({
            where: {
              projectId: invite.projectId,
              category:
                "MENTORSHIP_AND_ADVISORY",
            },
            transaction,
          });

        isFirstMentor =
          mentorCount === 0;
      }

      await ProjectTeam.create(
        {
          projectId: invite.projectId,

          userId: req.user.id,

          projectRole: "MEMBER",

          role: invite.role,

          category: invite.category,

          joinedAt: new Date(),
        },
        {
          transaction,
        }
      );

      /* =====================================================
         FIRST MENTOR JOINED
         FORCE ACTIVE CHARTER BACK TO DRAFT
      ===================================================== */

      if (isFirstMentor) {

        const charter =
          await ProjectCharter.findOne({
            where: {
              projectId:
                invite.projectId,
            },
            transaction,
          });

        if (
          charter?.activeVersionId
        ) {

          const activeVersion =
            await ProjectVersion.findByPk(
              charter.activeVersionId,
              {
                transaction,
              }
            );

          if (
            activeVersion &&
            activeVersion.validationStatus ===
              "ACCEPTED"
          ) {

            await activeVersion.update(
              {
                validationStatus:
                  "DRAFT",
              },
              {
                transaction,
              }
            );

            console.log(
              `📘 Charter ${activeVersion.id} moved back to DRAFT because first mentor joined`
            );
          }
        }
      }
    }

    /* =====================================================
       ACCEPT INVITE
    ===================================================== */

    invite.receiverId = req.user.id;

    invite.status = "ACCEPTED";

    invite.acceptedAt = new Date();

    invite.magicToken = null;

    invite.expiresAt = null;

    await invite.save({
      transaction,
    });

    /* =====================================================
       COMMIT
    ===================================================== */

    await transaction.commit();

    /* =====================================================
       RESPONSE
    ===================================================== */

    return res.status(200).json({
      message:
        "Invitation accepted successfully",

      project: {
        id: invite.projectId,
        title:
          project.projectTitle ||
          project.Teamname,
      },

      role: {
        projectRole: "MEMBER",
        role: invite.role,
        category: invite.category,
      },

      invite: {
        id: invite.id,
        status: invite.status,
        acceptedAt: invite.acceptedAt,
      },
    });

  } catch (error) {

    if (transaction) {
      await transaction.rollback();
    }

    console.error(
      "Accept external invite error:",
      error.response?.data ||
      error.message ||
      error
    );

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

module.exports = {
  sendInvite,
  getSentProjectRequests,
  getInviteInfo,
  acceptExternalInvite
};