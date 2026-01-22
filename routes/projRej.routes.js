const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const validateProjReg = require("../middleware/joivalidation");
const { createProjectRegistration, getMyProjects, getProjectById }  = require("../controllers/ProjRej.controller");
const requirePermission =  require("../middleware/requirePermission");
// Team leader submits project
router.post(
    "/register",
    auth,    
   // ⬅ Check user permissions
    validateProjReg,    // ⬅ Validate body fields
    createProjectRegistration
);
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

module.exports = router;
