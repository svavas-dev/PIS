'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      UPDATE project_versions
      SET "risksAndAssumptions" = "risksAndChallenges"
      WHERE "risksAndChallenges" IS NOT NULL;
    `);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      UPDATE project_versions
      SET "risksAndAssumptions" = NULL;
    `);
  }
};