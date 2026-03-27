'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("project_teams", "projectRole", {
      type: Sequelize.ENUM("LEADER", "MEMBER"),
      defaultValue: "MEMBER",
    });

    await queryInterface.addColumn("project_teams", "category", {
      type: Sequelize.STRING,
    });

    // optional: remove old ENUM if needed
    // await queryInterface.removeColumn("project_team", "role");
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("project_teams", "projectRole");
    await queryInterface.removeColumn("project_teams", "category");
  },
};