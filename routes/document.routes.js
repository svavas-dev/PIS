const express = require("express");
const router = express.Router();

const upload = require("../middleware/upload");
const authMiddleware = require("../middleware/auth");
const projectDocController = require("../controllers/document.controller");

/* ============================================
   PROJECT DOCUMENT ROUTES
============================================ */

// Upload file
router.post(
  "/projects/documents/upload",
  authMiddleware,
  upload.single("file"),
  projectDocController.uploadProjectDocument
);

// Attach file to project
router.patch(
  "/projects/documents/:id/attach",
  authMiddleware,
  projectDocController.attachDocumentToProject
);

// Get project documents
router.get(
  "/projects/:projectId/documents",
  authMiddleware,
  projectDocController.getProjectDocuments
);

module.exports = router;
