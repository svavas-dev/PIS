// controllers/department.controller.js
const Department = require("../models/departments");
const DepartmentMember = require("../models/departmentmember");
const { ProjReg } = require("../models");
const { Sequelize } = require("sequelize");
const createDepartment = async (req, res) => {
  try {
    /* AUTH CHECK */
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const projectId = req.params.projectId;
    const { name, description } = req.body;

    /* VALIDATION */
    if (!name || !description) {
      return res.status(400).json({
        message: "Name and description are required",
      });
    }

    /* PROJECT CHECK */
    const project = await ProjReg.findByPk(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    /* AUTHORIZATION (TEAM_LEAD CHECK FROM DB) */
    if (project.ProjectLeaderId !== userId) {
      return res.status(403).json({
        message: "Only TEAM_LEAD can create departments",
      });
    }

    /* CREATE */
    const department = await Department.create({
      projectId,
      name: name.trim(),
      description: description.trim(),
    });

    return res.status(201).json({
      message: "Department created successfully",
      data: department,
    });

  } catch (err) {
    console.error("CREATE DEPARTMENT FAILED:", err);
    return res.status(500).json({
      message: "Unexpected server error",
      error: err.message,
    });
  }
};
const getDepartments = async (req, res) => {
  try {
    /* ===============================
       AUTH CHECK
    =============================== */
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.id;
    const projectId = req.params.projectId;

    /* ===============================
       PROJECT CHECK
    =============================== */
    const project = await ProjReg.findByPk(projectId);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    /* ===============================
       FETCH DEPARTMENTS + MEMBER COUNT
    =============================== */
    const departments = await Department.findAll({
      where: { projectId },
      attributes: [
        "id",
        "name",
        "description",
        [
          Sequelize.fn("COUNT", Sequelize.col("deptMembers.id")),
          "membersCount",
        ],
      ],
      include: [
        {
          model: DepartmentMember,
          as: "deptMembers",   // ✅ MUST MATCH ASSOCIATION
          attributes: [],
        },
      ],
      group: ["Department.id"],
      order: [["createdAt", "ASC"]],
    });

    return res.status(200).json({ data: departments });

  } catch (err) {
    console.error("GET DEPARTMENTS FAILED:", err);
    return res.status(500).json({
      message: "Failed to fetch departments",
      error: err.message,
    });
  }
};
module.exports = { createDepartment, getDepartments };
