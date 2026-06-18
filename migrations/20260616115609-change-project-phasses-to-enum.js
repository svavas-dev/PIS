module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('proj_reg', 'projectPhase', {
      type: Sequelize.ENUM(
        'IDEATION',
        'INITIATION',
        'PLANNING',
        'EARLY_EXECUTION',
        'ACTIVE_DEVELOPMENT',
        'MONITORING_CONTROL'
      ),
      allowNull: false,
      defaultValue: 'IDEATION'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('proj_reg', 'projectPhase', {
      type: Sequelize.ENUM(
        'INITIATION',
        'PLANNING',
        'EARLY_EXECUTION',
        'ACTIVE_DEVELOPMENT',
        'MONITORING_CONTROL'
      ),
      allowNull: false,
      defaultValue: 'INITIATION'
    });
  }
};