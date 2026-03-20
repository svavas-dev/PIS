'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {

    await queryInterface.addConstraint('proj_reg', {
      fields: ['nicCode'],
      type: 'foreign key',
      name: 'fk_proj_reg_nicCode',
      references: {
        table: 'nic_codes',
        field: 'code'
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE'
    });

  },

  async down(queryInterface, Sequelize) {

    await queryInterface.removeConstraint(
      'proj_reg',
      'fk_proj_reg_nicCode'
    );

  }
};