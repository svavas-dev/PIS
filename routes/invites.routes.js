const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const requirePermission = require("../middleware/requirePermission");
 const { sendInviteByUsername
, getSentProjectRequests
 } = require("../controllers/invite.controller");
/**
 * 
 * Send an invite by username
 * Example: POST /invites/send-by-username
 * */
router.post("/invites/send-by-username", auth, sendInviteByUsername);
/**
 * 
 * Get sent project requests for the current user
 * Example: GET /invites/sent-requests
 * */
router.get("/invites/sent-requests", auth, getSentProjectRequests);

module.exports = router;