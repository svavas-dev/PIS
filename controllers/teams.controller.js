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
       VALIDATE IAM BASE URL (CRITICAL)
    =============================== */
    const baseURL = (process.env.IAM_BASE_URL || "").trim();

    console.log("🔍 IAM BASE URL (runtime):", JSON.stringify(baseURL));

    if (!baseURL || !baseURL.startsWith("http")) {
      console.error("❌ INVALID IAM BASE URL:", baseURL);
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
          if (!baseURL) {
            throw new Error("IAM_BASE_URL missing");
          }

          const url = `${baseURL}/api/teamsprofile/profile/${member.userId}`;

          console.log("🌐 IAM URL:", url);

          const profileRes = await axios.get(url, {
            headers: {
              Authorization: req.headers.authorization || "",
            },
            timeout: 5000,
          });

          const p = profileRes.data?.data || profileRes.data || {};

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
            url: `${baseURL}/api/...`,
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
           FINAL RESPONSE
        =============================== */
        return {
          userId: member.userId,
          role: member.role,
          joinedAt: member.createdAt,
          department: departmentName,
          status: "active",
          name: profileData.name,
          email: profileData.email,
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