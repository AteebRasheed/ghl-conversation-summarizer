require("dotenv").config();
const express = require("express");
const connectDB = require("./config/db");
const conversationRoutes = require("./routes/conversationRoutes");

const app = express();
app.use(express.json());

// Request logger so you can show live incoming GHL webhook hits on Loom
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api", conversationRoutes);

const startServer = async () => {
  await connectDB();

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    // console.log(`Webhook endpoint: POST http://localhost:${PORT}/api/analyzeconversation`);
  });
};

startServer();