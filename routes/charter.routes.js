const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const requirePermission = require("../middleware/requirePermission");
const {
  createCharter,
  getActiveCharterByProject,
  getCharterVersionsByProject,
  getCharterVersionById,
  acceptCharterVersion,
  createNewCharterVersion,
  updateCharterVersion,
  getProjectTaskTargets,
  validateTaskTarget,
  getProjectRoles,
  submitCharterForReview,
  reviewCharter,
  getCharterReviews,
  getReviewComments,
  addReviewComment,
} = require("../controllers/charter.controller");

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
  "/project/:projectId/task-targets",
  auth,
  getProjectTaskTargets
);
router.post(
  "/task-target/validate",
  auth,
  validateTaskTarget
);

router.post(
  "/version/:versionId/submit",
  auth,
  submitCharterForReview
);

router.post(
  "/version/:versionId/review",
  auth,
  reviewCharter
);

router.get(
  "/version/:versionId/reviews",
  auth,
  getCharterReviews
);

router.post(
  "/review/:reviewId/comments",
  auth,
  addReviewComment
);

router.get(
  "/review/:reviewId/comments",
  auth,
  getReviewComments
);

module.exports = router;
