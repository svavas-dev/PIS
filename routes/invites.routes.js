const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const { sendInvite, getSentProjectRequests } = require("../controllers/invite.controller");
console.log("🔥 INVITES ROUTES FILE LOADED");
router.get("/debug", (req,res)=>res.send("INVITE ROUTER WORKS"));
router.use((req, res, next) => {
  console.log("➡️ Request ENTERED invites router:", req.method, req.originalUrl);
  next();
});

// POST /api/invites/send-by-username
router.post("/send-by-username", auth, sendInvite);

// GET /api/invites/sent-requests
router.get("/sent-requests", auth, getSentProjectRequests);

module.exports = router;
