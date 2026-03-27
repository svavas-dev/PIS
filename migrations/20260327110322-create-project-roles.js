'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("project_roles", {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.UUIDV4,
      },
      projectId: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      roleName: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      category: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      isOpen: {
        type: Sequelize.BOOLEAN,
        defaultValue: true,
      },
      maxCount: {
        type: Sequelize.INTEGER,
        defaultValue: 1,
      },
      currentCount: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
      },
      createdAt: Sequelize.DATE,
      updatedAt: Sequelize.DATE,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("project_roles");
  },
};