'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn(
      'project_phase_status',
      'phase',
      {
        type: Sequelize.ENUM(
          'Problem Identification & Validation',
          'Ideation & Concept Validation',
          'PoC',
          'Prototype',
          'Pilot',
          'Deployment'
        ),
        allowNull: false,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn(
      'project_phase_status',
      'phase',
      {
        type: Sequelize.ENUM(
          'INITIATION',
          'PLANNING',
          'EARLY_EXECUTION',
          'ACTIVE_DEVELOPMENT',
          'MONITORING_CONTROL'
        ),
        allowNull: false,
      }
    );
  },
};