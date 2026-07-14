'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('proj_reg', 'projectPhase', {
      type: Sequelize.ENUM(
        // PUT YOUR NEW ENUM VALUES HERE
        'Problem Identification & Validation',
        'Ideation & Concept Validation',
        'PoC',
        'Prototype',
        'Pilot',
        'Deployment'
      ),
      allowNull: false,
      defaultValue: 'Problem Identification & Validation',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('proj_reg', 'projectPhase', {
      type: Sequelize.ENUM(
        // PUT THE OLD ENUM VALUES HERE
        'INITIATION',
        'PLANNING',
        'EARLY_EXECUTION',
        'ACTIVE_DEVELOPMENT',
        'MONITORING_CONTROL'
      ),
      allowNull: false,
      defaultValue: 'INITIATION',
    });
  }
};