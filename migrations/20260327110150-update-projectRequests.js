'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("project_requests", "role", {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn("project_requests", "category", {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.addColumn("project_requests", "isExternal", {
      type: Sequelize.BOOLEAN,
      defaultValue: false,
    });

    await queryInterface.addColumn("project_requests", "email", {
      type: Sequelize.STRING,
    });

    await queryInterface.addColumn("project_requests", "magicToken", {
      type: Sequelize.STRING,
    });

    await queryInterface.addColumn("project_requests", "expiresAt", {
      type: Sequelize.DATE,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("project_requests", "role");
    await queryInterface.removeColumn("project_requests", "category");
    await queryInterface.removeColumn("project_requests", "isExternal");
    await queryInterface.removeColumn("project_requests", "email");
    await queryInterface.removeColumn("project_requests", "magicToken");
    await queryInterface.removeColumn("project_requests", "expiresAt");
  },
};