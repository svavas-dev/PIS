'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('nic_codes', {
      code: {
        type: Sequelize.STRING(5),
        allowNull: false,
        primaryKey: true
      },
      section: {
        type: Sequelize.STRING(1),
        allowNull: false
      },
      division: {
        type: Sequelize.STRING(2),
        allowNull: false
      },
      group_code: {
        type: Sequelize.STRING(3),
        allowNull: false
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('nic_codes');
  }
};