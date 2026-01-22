const roles = require("../rbac/roles");

module.exports = (requiredPermission) => {
  return (req, res, next) => {
    const role = req.user.role;

    if (!role || !roles[role]) {
      return res.status(403).json({ message: "Role not allowed" });
    }

    if (!roles[role].includes(requiredPermission)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    next();
  };
};
