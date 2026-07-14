module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.removeColumn(
      "csfs",
      "targetOutcome"
    );
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      "csfs",
      "targetOutcome",
      {
        type: Sequelize.TEXT,
        allowNull: true,
      }
    );
  },
};