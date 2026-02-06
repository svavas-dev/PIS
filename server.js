require("dotenv").config();
const express = require("express");
const app = express();
const cors = require("cors");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
const morgan = require("morgan");

const sequelize = require("./config/db");
const projRegRoutes = require("./routes/projRej.routes");
const requestRoutes = require("./routes/request.routes");
const charterRoutes = require("./routes/charter.routes");
const inviteRoutes = require("./routes/invites.routes");
const documentRoutes = require("./routes/document.routes")
const departmentRoutes = require("./routes/department.routes")
const teamRoutes = require("./routes/teams.routes")
// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(morgan("combined", {
  stream: {
    write: (message) => console.log(message.trim())
  }}));
// Health Check

app.get("/", (req, res) => {
    res.send("PIS is running..........");
});

// Swagger setup
const swaggerOptions = {
    definition: {
        openapi: "3.0.0",
        info: {
            title: "PIS Microservice API",
            version: "1.0.0",
            description: "API documentation for PIS microservice",
        },
        servers: [
            {
                url: `http://localhost:${process.env.PORT || 5000}`, // dynamic port
            },
        ],
    },
    apis: ["./routes/*.js"], // Path to your route files
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);


app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use('/uploads', express.static('uploads'));

app.use("/api/projreg", projRegRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/charter", charterRoutes);
app.use("/api/invites", inviteRoutes);
app.use("/api/docs", documentRoutes)
app.use("/api/dept", departmentRoutes)
app.use("/api/teams", teamRoutes )
app.use((err, req, res, next) => {
    console.error("Server Error:", err);
    res.status(500).json({ message: "Internal Server Error" });
});
// Connect to DB and start server
 sequelize.authenticate()
    .then(() => {
        console.log("✓ Database connected");

        // Sync models (optional—but good in dev)
        return sequelize.sync({ alter: true });

    })
    .then(() => {
        const PORT = process.env.PORT || 5000;
        app.listen(PORT, () => {
            console.log(`PIS running on port ${PORT}`);
        });
     })
     .catch((err) => {
         console.error("Unable to connect to the database:", err);
     });
