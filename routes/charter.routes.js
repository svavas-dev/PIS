const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const requirePermission = require("../middleware/requirePermission");
const { createCharter, getActiveCharterByProject, getCharterVersionsByProject, getCharterVersionById, acceptCharterVersion, createNewCharterVersion, updateCharterVersion, getProjectCSFs, getProjectRoles }  = require("../controllers/charter.controller");

// Create project charter
router.post(
    "/project/:projectId/charter",
    auth,
  createCharter ,
);

router.get(
    "/project/:projectId/roles",
    auth,
  getProjectRoles
);

router.get(
  "/project/:projectId/charter/active",
  auth,
  getActiveCharterByProject
);

router.get(
  "/project/:projectId/charter/versions",
  auth,
  getCharterVersionsByProject
);

router.get(
  "/version/:versionId",
  auth,
  getCharterVersionById
);

router.post(
  "/version/:versionId/accept",
  auth,
  acceptCharterVersion
);

router.post(
  "/version/:baseVersionId/new",
  auth,
  createNewCharterVersion
);

router.put(
  "/version/:versionId",
  auth,
  updateCharterVersion
);

router.get(
  "/project/:projectId/csfs",
  auth,
  getProjectCSFs
);

module.exports = router;
