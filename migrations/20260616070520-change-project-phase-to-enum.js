module.exports = {
  async up(queryInterface, Sequelize) {

    // Normalize old values
    await queryInterface.sequelize.query(`
      UPDATE proj_reg
      SET projectPhase = 'PLANNING'
      WHERE projectPhase = 'Planning'
    `);

    await queryInterface.sequelize.query(`
      UPDATE proj_reg
      SET projectPhase = 'EARLY_EXECUTION'
      WHERE projectPhase = 'Early Execution'
    `);

    await queryInterface.sequelize.query(`
      UPDATE proj_reg
      SET projectPhase = 'ACTIVE_DEVELOPMENT'
      WHERE projectPhase = 'Active Development'
    `);

    await queryInterface.sequelize.query(`
      UPDATE proj_reg
      SET projectPhase = 'MONITORING_CONTROL'
      WHERE projectPhase = 'Monitoring & Control'
    `);

    // Convert column to ENUM
    await queryInterface.changeColumn('proj_reg', 'projectPhase', {
      type: Sequelize.ENUM(
        'INITIATION',
        'PLANNING',
        'EARLY_EXECUTION',
        'ACTIVE_DEVELOPMENT',
        'MONITORING_CONTROL'
      ),
      allowNull: false
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('proj_reg', 'projectPhase', {
      type: Sequelize.STRING,
      allowNull: false
    });
  }
};