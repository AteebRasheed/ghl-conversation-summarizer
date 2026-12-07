const mongoose = require("mongoose");

const conversationNoteSchema = new mongoose.Schema(
  {
    contactId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    account: {
      type: String,
      default: "default",
    },
    note: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    dateAdded: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: "conversationNotes",
  }
);

module.exports = mongoose.model("ConversationNote", conversationNoteSchema);