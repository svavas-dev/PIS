'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {

    // Requests
    await queryInterface.changeColumn('project_requests', 'senderId', {
      type: Sequelize.UUID,
      allowNull: false,
    });

    await queryInterface.changeColumn('project_requests', 'receiverId', {
      type: Sequelize.UUID,
      allowNull: false,
    });

    // Team
    await queryInterface.changeColumn('project_teams', 'userId', {
      type: Sequelize.UUID,
      allowNull: false,
    });

    // Project Leader
    await queryInterface.changeColumn('proj_reg', 'ProjectLeaderId', {
      type: Sequelize.UUID,
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('project_requests', 'senderId', { type: Sequelize.INTEGER });
    await queryInterface.changeColumn('project_requests', 'receiverId', { type: Sequelize.INTEGER });
    await queryInterface.changeColumn('project_teams', 'userId', { type: Sequelize.INTEGER });
    await queryInterface.changeColumn('proj_reg', 'ProjectLeaderId', { type: Sequelize.INTEGER });
  }
};
