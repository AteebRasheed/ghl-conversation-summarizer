const ConversationNote = require("../models/ConversationNote");
const { fetchAllMessages, createNote } = require("../services/ghlService");
const { analyzeConversation } = require("../services/aiService");
const {
  calculateDaysSinceLastResponse,
  buildConversationData,
} = require("../utils/conversationUtils");

const runSummarization = async ({
  contactId,
  account = "default",
  existingNote = null,
}) => {
  const apiKey = process.env.GHL_API_KEY;
  const locationId = process.env.GHL_LOCATION_ID;

  console.log(`Running conversation analysis for contact: ${contactId}`);

  const allMessages = await fetchAllMessages({
    contactId,
    lastNoteDate: existingNote ? existingNote.dateAdded : null,
    apiKey,
    locationId,
  });

  if (allMessages.length === 0) {
    console.log(`No new messages found for contact ${contactId}.`);
    return { status: "NO_MESSAGES", message: "No new messages found." };
  }

  const daysSinceLastResponse = calculateDaysSinceLastResponse(allMessages);
  const conversationData = buildConversationData(allMessages);

  if (!conversationData) {
    return {
      status: "NO_VALID_MESSAGES",
      message: "No valid messages (with 3+ words).",
    };
  }

  const isComparison = Boolean(existingNote?.note);
  const aiResult = await analyzeConversation(
    conversationData,
    existingNote?.note || null,
    isComparison
  );

  if (!aiResult) {
    console.error(`AI analysis failed for contact ${contactId}.`);
    return { status: "AI_FAILED", message: "AI analysis failed." };
  }

  if (aiResult.status === "NO_CHANGES") {
    console.log(
      `Gemini returned NO_CHANGES for contact ${contactId} — skipping GHL note creation.`
    );
    return {
      status: "NO_CHANGES",
      message: "No substantive changes detected.",
      note: existingNote.note,
    };
  }

  const noteCreated = await createNote({
    contactId,
    noteContent: aiResult.parsed,
    daysSinceLastResponse,
    apiKey,
  });

  if (noteCreated) {
    await ConversationNote.findOneAndUpdate(
      { contactId },
      {
        $set: {
          contactId,
          note: aiResult.parsed,
          dateAdded: new Date(),
          account,
        },
      },
      { upsert: true, new: true }
    );
    console.log(`Saved summary state to MongoDB for contact ${contactId}.`);
  }

  return {
    status: "UPDATED",
    message: "Conversation summarized and GHL note created.",
    note: aiResult.parsed,
  };
};

const analyzeConversationHandler = async (req, res) => {
  try {
    const contactId = req.body?.contact_id || req.body?.contactId;
    const bypass = Boolean(req.body?.customData?.bypass);
    const account =
      req.body?.customData?.account || req.body?.account || "default";

    if (!contactId) {
      return res
        .status(400)
        .json({ message: "Missing contact_id in request body." });
    }

    const existingNote = await ConversationNote.findOne({ contactId });
    const refreshDays = Number(process.env.NOTE_REFRESH_DAYS || 5);

    if (existingNote && !bypass) {
      const daysSinceLast =
        (Date.now() - new Date(existingNote.dateAdded).getTime()) /
        (1000 * 60 * 60 * 24);

      if (Math.floor(daysSinceLast) < refreshDays) {
        const msg = `Existing note is less than ${refreshDays} days old — skipping generation.`;
        console.log(msg);
        return res.status(200).json({ status: "SKIPPED", message: msg });
      }
    }

    const result = await runSummarization({
      contactId,
      account,
      existingNote,
    });
    const statusCode = result.status === "AI_FAILED" ? 500 : 200;

    return res.status(statusCode).json(result);
  } catch (error) {
    console.error("Controller Error:", error);
    return res.status(500).json({
      source: "ConversationController",
      code: "analysis_failed",
      message: error.message,
    });
  }
};

module.exports = {
  analyzeConversationHandler,
  runSummarization,
};