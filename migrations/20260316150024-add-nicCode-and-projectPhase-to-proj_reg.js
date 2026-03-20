'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('proj_reg', 'nicCode', {
      type: Sequelize.STRING(5),
      allowNull: true
    });

    await queryInterface.addColumn('proj_reg', 'projectPhase', {
      type: Sequelize.STRING,
      allowNull: true
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('proj_reg', 'projectPhase');
    await queryInterface.removeColumn('proj_reg', 'nicCode');
  }
};