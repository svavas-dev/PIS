module.exports = {
  async up(queryInterface, Sequelize) {

    await queryInterface.createTable("kras", {

      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.UUIDV4,
      },

      csfId: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: "csfs",
          key: "id",
        },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },

      title: {
        type: Sequelize.TEXT,
        allowNull: false,
      },

      description: {
        type: Sequelize.TEXT,
      },

      weight: {
        type: Sequelize.FLOAT,
      },

      displayOrder: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },

      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },

      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },

    });

  },

  async down(queryInterface) {
    await queryInterface.dropTable("kras");
  },
};