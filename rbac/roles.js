const permissions = {...require("./permissions")};

const roles = {
    TEAM_LEAD: [
        permissions.PROJECT_REGISTER,
        permissions.UPDATE_PROJECT,
        permissions.DELETE_PROJECT,
        permissions.EDIT_PROJECT,
        permissions.VIEW_REG_FORM,
        permissions.SUBMIT_REG_FORM,
        permissions.CHARTER_CREATE,
        permissions.CHARTER_UPDATE,
        permissions.CHARTER_DELETE,
        permissions.VIEW_CHARTER,
        permissions.ADD_TEAM_MEMBER,
        permissions.REMOVE_TEAM_MEMBER,
        permissions.VIEW_TEAM,
        permissions.ADD_MENTOR,
        permissions.REMOVE_MENTOR,
        permissions.VIEW_MENTORS,
        permissions.ADD_FACULTY_MENTOR,
        permissions.REMOVE_FACULTY_MENTOR,
        permissions.VIEW_FACULTY_MENTORS,
        permissions.RESPOND_TO_PROJ_REQ,
        permissions.VIEW_PROJECT_REQUESTS
    ],
    TEAM_MEMBER: [
        permissions.VIEW_CHARTER,
        permissions.VIEW_TEAM,
        permissions.VIEW_MENTORS,
        permissions.VIEW_FACULTY_MENTORS
    ],
}