const axios = require("axios");
const { ProjectTeam, Department, DepartmentMember } = require("../models");

const getProjectTeamMembers = async (req, res) => {
  try {
    /* ===============================
       AUTH CHECK
    =============================== */
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { projectId } = req.params;

    /* ===============================
       FETCH PROJECT TEAM
    =============================== */
    const teamMembers = await ProjectTeam.findAll({
      where: { projectId },
      attributes: ["userId", "role", "createdAt"],
      raw: true,
    });

    if (!teamMembers.length) {
      return res.status(200).json({ data: [] });
    }

    /* ===============================
       ENRICH DATA
    =============================== */
    const enrichedMembers = await Promise.all(
      teamMembers.map(async (member) => {
        let profileData = {
          name: null,
          email: null,
        };

        let departmentName = "Unassigned";

        /* ===============================
           IAM PROFILE FETCH (SAFE)
        =============================== */
        try {
          if (!req.headers.authorization) {
            console.warn("⚠️ Missing auth header for IAM call");
          }

          const profileRes = await axios.get(
            `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${member.userId}`,
            {
              headers: {
                Authorization: req.headers.authorization || "",
              },
              timeout: 5000, // avoid hanging
            }
          );

          console.log("✅ IAM RAW:", profileRes.data);

          // Handle different response shapes
          const p = profileRes.data?.data || profileRes.data || {};

          // Handle different naming conventions
          const firstName =
            p.firstName || p.Firstname || p.firstname || "";
          const lastName =
            p.lastName || p.lastname || p.Lastname || "";

          const fullName = `${firstName} ${lastName}`.trim();

          profileData = {
            name: fullName || null,
            email: p.email || p.Email || null,
          };

        } catch (err) {
          console.error("❌ IAM FETCH FAILED:", {
            userId: member.userId,
            status: err.response?.status,
            data: err.response?.data,
            message: err.message,
          });
        }

        /* ===============================
           DEPARTMENT FETCH
        =============================== */
        try {
          const dept = await Department.findOne({
            attributes: ["name"],
            include: [
              {
                model: DepartmentMember,
                as: "deptMembers",
                where: { projectTeamId: member.userId },
                required: false,
              },
            ],
          });

          if (dept) departmentName = dept.name;
        } catch (err) {
          console.error("❌ DEPARTMENT FETCH FAILED:", err.message);
        }

        /* ===============================
           FINAL RESPONSE OBJECT
        =============================== */
        return {
          userId: member.userId,
          role: member.role,
          joinedAt: member.createdAt,
          department: departmentName,
          status: "active",

          // fallback only if absolutely needed
          name: profileData.name || null,
          email: profileData.email || null,
        };
      })
    );

    return res.status(200).json({ data: enrichedMembers });

  } catch (err) {
    console.error("❌ GET PROJECT TEAM FAILED:", err);
    return res.status(500).json({
      message: "Failed to fetch team members",
      error: err.message,
    });
  }
};

module.exports = { getProjectTeamMembers };