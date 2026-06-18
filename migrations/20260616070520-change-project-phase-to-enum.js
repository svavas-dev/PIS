module.exports = {
  async up(queryInterface, Sequelize) {

    // Normalize existing production values

    await queryInterface.sequelize.query(`
      UPDATE proj_reg
      SET projectPhase = 'INITIATION'
      WHERE projectPhase = 'initiation'
    `);

    await queryInterface.sequelize.query(`
      UPDATE proj_reg
      SET projectPhase = 'EARLY_EXECUTION'
      WHERE projectPhase = 'execution_phase1'
    `);

    await queryInterface.sequelize.query(`
      UPDATE proj_reg
      SET projectPhase = 'ACTIVE_DEVELOPMENT'
      WHERE projectPhase = 'execution_phase2'
    `);

    // Optional safety cleanup if any older values exist

    await queryInterface.sequelize.query(`
      UPDATE proj_reg
      SET projectPhase = 'PLANNING'
      WHERE projectPhase IN ('Planning', 'planning')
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

    // Convert to ENUM

    await queryInterface.changeColumn(
      'proj_reg',
      'projectPhase',
      {
        type: Sequelize.ENUM(
          'INITIATION',
          'PLANNING',
          'EARLY_EXECUTION',
          'ACTIVE_DEVELOPMENT',
          'MONITORING_CONTROL'
        ),
        allowNull: false,
        defaultValue: 'INITIATION'
      }
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn(
      'proj_reg',
      'projectPhase',
      {
        type: Sequelize.STRING,
        allowNull: false
      }
    );
  }
};