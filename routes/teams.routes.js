const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/auth");
const teamController = require("../controllers/teams.controller");

router.get(
  "/projects/:projectId/team/members",
  authMiddleware,
  teamController.getProjectTeamMembers
);

module.exports = router;
