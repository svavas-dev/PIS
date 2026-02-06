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
       FETCH PROJECT TEAM FROM PIS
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
       ENRICH DATA FROM IAM + DEPARTMENT
    =============================== */
    const enrichedMembers = await Promise.all(
      teamMembers.map(async (member) => {
        let profileData = {};
        let departmentName = "Unassigned";

        /* 🔹 IAM PROFILE FETCH */
        try {
      const profileRes = await axios.get(
  `${process.env.IAM_BASE_URL}/api/teamsprofile/profile/${member.userId}`,

            { headers: { Authorization: req.headers.authorization } }
          );

          const p = profileRes.data;
          profileData = {
            name: `${p.Firstname || ""} ${p.lastname || ""}`.trim(),
            email: p.email || "",
          };
        } catch (err) {
          console.log("IAM fetch failed for:", member.userId);
        }

        /* 🔹 DEPARTMENT FETCH */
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

        return {
          userId: member.userId,
          role: member.role,
          joinedAt: member.createdAt,
          department: departmentName,
          status: "active",
          ...profileData,
        };
      })
    );

    return res.status(200).json({ data: enrichedMembers });

  } catch (err) {
    console.error("GET PROJECT TEAM FAILED:", err);
    return res.status(500).json({
      message: "Failed to fetch team members",
      error: err.message,
    });
  }
};

module.exports = { getProjectTeamMembers };
