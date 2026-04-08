module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn("project_requests", "role", {
      type: Sequelize.STRING,
      allowNull: true,
    });

    await queryInterface.changeColumn("project_requests", "category", {
      type: Sequelize.STRING,
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn("project_requests", "role", {
      type: Sequelize.STRING,
      allowNull: false,
    });

    await queryInterface.changeColumn("project_requests", "category", {
      type: Sequelize.STRING,
      allowNull: false,
    });
  },
};