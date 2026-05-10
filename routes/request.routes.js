const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const requirePermission = require("../middleware/requirePermission");
const {
    searchprojects,
    sendProjectRequest,
    getProjectRequests,
    respondToProjectRequest,
    getReceivedInvites,
    respondToInvite
} = require("../controllers/request.controller");
/**
 * 
 * Search projects by name (partial match)
 * Example: GET /projects/search?q=projectName
 * */
router.get("/projects/search", auth, searchprojects);
/**
 * 
 * Send a project request
 * Example: POST /requests/send
 * */
router.post("/requests/send", auth, sendProjectRequest);
/**
 * 
 * Get project requests for the current user
 * Example: GET /requests/myrequests
 * */
router.get("/requests/myrequests", auth, getProjectRequests);
/**
 * 
 * Respond to a project request (ACCEPTED or REJECTED)
 * Example: POST /requests/respond
 * */
router.post("/requests/respond", auth, respondToProjectRequest);
/**
 *
 * Get received project invites
 * Example: GET /invites/received
 *
 */
router.get(
  "/invites/received",
  auth,
  getReceivedInvites
);

/**
 *
 * Respond to project invite
 * ACCEPTED or REJECTED
 *
 * Example:
 * POST /invites/respond
 *
 */
router.post(
  "/invites/respond",
  auth,
  respondToInvite
);

module.exports = router;