const express = require("express");

const router = express.Router();

const auth = require("../middleware/auth");

const {
  sendInvite,
  getSentProjectRequests,
  getInviteInfo,
  acceptExternalInvite
} = require("../controllers/invite.controller");

console.log("🔥 INVITES ROUTES FILE LOADED");

router.get("/debug", (req, res) =>
  res.send("INVITE ROUTER WORKS")
);

router.use((req, res, next) => {

  next();
});

/* =====================================================
   SEND INVITE
===================================================== */

router.post(
  "/send-by-username",
  auth,
  sendInvite
);

/* =====================================================
   GET SENT INVITES
===================================================== */

router.get(
  "/sent-requests",
  auth,
  getSentProjectRequests
);

/* =====================================================
   VALIDATE MAGIC INVITE LINK
===================================================== */

router.get(
  "/validate",
  getInviteInfo
);
/* =====================================================
   ACCEPT EXTERNAL INVITE
===================================================== */

router.post(
  "/accept-external",
  auth,
  acceptExternalInvite
);

module.exports = router;