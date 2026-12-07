const express = require("express");
const {
  analyzeConversationHandler,
} = require("../controllers/conversationController");

const router = express.Router();

router.post("/analyzeconversation", analyzeConversationHandler);

module.exports = router;