'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('project_teams', 'role', {
      type: Sequelize.STRING,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('project_teams', 'role', {
      type: Sequelize.STRING,
      allowNull: false,
    });
  },
};