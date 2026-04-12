const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const validateProjReg = require("../middleware/joivalidation");
const { createProjectRegistration, getMyProjects, getProjectById,
     getUserRoleInProject, getallprojectmembers, getProjectInfoCard, getNicCodes, getProjectMeta }  = require("../controllers/ProjRej.controller");
const requirePermission =  require("../middleware/requirePermission");
// Team leader submits project
router.post(
    "/register",
    auth,    
   // ⬅ Check user permissions
      // ⬅ Validate body fields
    createProjectRegistration
);
router.get("/nic", getNicCodes);
router.get(
    "/myprojects",
auth,
  
    getMyProjects
);
 router.get(
    "/project/:id",
    auth,
        getProjectById
);
router.get(
  "/project/:projectId/role",
  auth,
  getUserRoleInProject
);

router.get(
    "/project/:projectId/members",
    auth,
    getallprojectmembers
);
router.get(
    "/project/:projectId/info",
    auth,
    getProjectInfoCard
);

router.get(
    "/project/:projectId/meta",
    auth,
    getProjectMeta
)
module.exports = router;
// new push 