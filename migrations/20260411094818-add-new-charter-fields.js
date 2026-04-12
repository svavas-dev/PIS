'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('project_versions', 'mission', {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    await queryInterface.addColumn('project_versions', 'vision', {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    await queryInterface.addColumn('project_versions', 'problemIdentified', {
      type: Sequelize.TEXT,
      allowNull: true,
    });

    await queryInterface.addColumn('project_versions', 'rolesAndResponsibilities', {
      type: Sequelize.JSON,
      allowNull: true,
    });

    await queryInterface.addColumn('project_versions', 'risksAndAssumptions', {
      type: Sequelize.TEXT,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('project_versions', 'mission');
    await queryInterface.removeColumn('project_versions', 'vision');
    await queryInterface.removeColumn('project_versions', 'problemIdentified');
    await queryInterface.removeColumn('project_versions', 'rolesAndResponsibilities');
    await queryInterface.removeColumn('project_versions', 'risksAndAssumptions');
  }
};