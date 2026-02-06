const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/auth");
const  departmentController = require("../controllers/department.controller");

router.post(
  "/projects/:projectId/departments",
  authMiddleware,
  departmentController.createDepartment
);
router.get(
    "/projects/:projectId/departments",
    authMiddleware,
    departmentController.getDepartments
)

module.exports = router;