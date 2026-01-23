const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const requirePermission = require("../middleware/requirePermission");
const { createCharter }  = require("../controllers/charter.controller");

// Create project charter
router.post(
    "/project/:projectId/charter",
    auth,
    requirePermission("CHARTER_CREATE"), 
  createCharter ,

);
module.exports = router;