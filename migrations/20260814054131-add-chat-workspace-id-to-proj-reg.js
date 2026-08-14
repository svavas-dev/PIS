'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('proj_reg', 'chat_workspace_id', {
      type: Sequelize.STRING(36),
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('proj_reg', 'chat_workspace_id');
  },
};