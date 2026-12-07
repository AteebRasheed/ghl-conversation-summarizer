const axios = require("axios");
const { sleep, formatGhlNoteHtml } = require("../utils/conversationUtils");

const fetchAllMessages = async ({
  contactId,
  lastNoteDate = null,
  apiKey = process.env.GHL_API_KEY,
  locationId = process.env.GHL_LOCATION_ID,
  nextPage = null,
  allMessages = [],
  attempt = 1,
}) => {
  try {
    console.log("Fetching conversation messages...");
    const baseUrl =
      process.env.GHL_BASE_URL || "https://services.leadconnectorhq.com";
    const url = new URL(`${baseUrl}/conversations/messages/export`);

    if (lastNoteDate) {
      url.searchParams.append("startDate", new Date(lastNoteDate).toISOString());
      url.searchParams.append("endDate", new Date().toISOString());
    }

    url.searchParams.append("locationId", locationId);
    url.searchParams.append("channel", "SMS");
    url.searchParams.append("limit", "500");
    url.searchParams.append("sort", "createdAt");
    url.searchParams.append("sortOrder", "asc");
    url.searchParams.append("contactId", contactId);
    if (nextPage) url.searchParams.append("cursor", nextPage);

    const { data } = await axios.get(url.toString(), {
      headers: {
        Accept: "application/json",
        Version: process.env.GHL_CONVERSATIONS_VERSION || "2021-04-15",
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (Array.isArray(data.messages)) {
      allMessages.push(...data.messages);
    }

    console.log(`Fetched ${allMessages.length} messages so far...`);

    if (data.nextCursor) {
      return fetchAllMessages({
        contactId,
        lastNoteDate,
        apiKey,
        locationId,
        nextPage: data.nextCursor,
        allMessages,
      });
    }

    console.log(`Total messages fetched: ${allMessages.length}`);
    return allMessages;
  } catch (error) {
    console.error(
      "Error fetching messages:",
      error.response?.data || error.message
    );

    if (attempt >= 3) {
      throw new Error(`Failed to fetch messages after ${attempt} attempts.`);
    }

    const waitMs = error.response?.status === 429 ? 30000 : 5000;
    console.log(
      `Retrying fetchAllMessages in ${waitMs / 1000}s (attempt ${attempt + 1}/3)...`
    );
    await sleep(waitMs);

    return fetchAllMessages({
      contactId,
      lastNoteDate,
      apiKey,
      locationId,
      nextPage,
      allMessages,
      attempt: attempt + 1,
    });
  }
};

const createNote = async ({
  contactId,
  noteContent,
  daysSinceLastResponse,
  apiKey = process.env.GHL_API_KEY,
  attempt = 1,
}) => {
  try {
    const formattedNote = formatGhlNoteHtml(noteContent, daysSinceLastResponse);
    const baseUrl =
      process.env.GHL_BASE_URL || "https://services.leadconnectorhq.com";

    const bodyPayload = { body: formattedNote };
    if (process.env.GHL_NOTE_USER_ID) {
      bodyPayload.userId = process.env.GHL_NOTE_USER_ID;
    }

    await axios.post(`${baseUrl}/contacts/${contactId}/notes`, bodyPayload, {
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Version: process.env.GHL_NOTES_VERSION || "2021-07-28",
        Authorization: `Bearer ${apiKey}`,
      },
    });

    console.log("Note created successfully in GHL!");
    return formattedNote;
  } catch (error) {
    console.error("Error creating note:", error.response?.data || error.message);

    if (attempt >= 3) {
      throw new Error(`Failed to create GHL note after ${attempt} attempts.`);
    }

    const waitMs = error.response?.status === 429 ? 30000 : 5000;
    console.log(
      `Retrying createNote in ${waitMs / 1000}s (attempt ${attempt + 1}/3)...`
    );
    await sleep(waitMs);

    return createNote({
      contactId,
      noteContent,
      daysSinceLastResponse,
      apiKey,
      attempt: attempt + 1,
    });
  }
};

module.exports = {
  fetchAllMessages,
  createNote,
};