require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const routes = require("./routes/api");
const errors = require("./middleware/errors");
const { startWorker } = require("./services/engine");
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));
app.use("/api", routes);
app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use(errors);
async function start() {
  if (!process.env.MONGO_URI) {
    console.error(
      "MONGO_URI is required. Copy server/.env.example to server/.env and configure MongoDB.",
    );
    process.exitCode = 1;
    return;
  }
  await mongoose.connect(process.env.MONGO_URI);
  startWorker();
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Workflow API listening on ${port}`));
}
if (require.main === module)
  start().catch((error) => {
    console.error(error);
    process.exit(1);
  });
module.exports = { app, start };
