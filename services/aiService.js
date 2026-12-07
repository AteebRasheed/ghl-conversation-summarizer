const axios = require("axios");

const BASE_PROMPT = `
"direction" — use exactly as provided ("inbound" = client message, "outbound" = company/agent message).
Date format must match this example: October 19th, 2025.
Use only explicit information found in the message content to fill details such as deal information, dates, and addresses.

If a data point is not explicitly mentioned, return it as an empty string ("") or 0 (for numbers) — EXCEPT for "latestDealConclusion".

IMPORTANT: Deal Conclusion Rule  
Extract a short, concise conclusion (10-15 words).
"latestDealConclusion" must NEVER be empty if the conversation contains ANY information that indicates what happened in that chat.  
Extract the outcome directly from what the client or agent said in the chat (10-15 words).
- When describing the client's action, NEVER use the word "lead".
- Instead, use the first name of the contact.

Focus the summary only on the last 2 months of conversation. Make it concise (4–5 lines) and present it as a single paragraph. Emphasize the main discussion topics and key points, using clear wording so it's obvious who said what. Avoid extra details and unnecessary back-and-forth.

Buyer Identity Rule:
- We (our company) are ALWAYS the buyer.
- Replace any references like "the buyer" with "us".
- When the client asks something about the buyer, rewrite it as them asking us.
- Example: "Tawana asked if the buyer fixes and flips" -> "Tawana asked us if we fix and flip."
- Internal acquisition reps (RepA, RepB, RepC) MUST NOT appear in the summary.
- Treat these names the same as "buyer" — they represent us.
- If they speak, summarize as: "We said...", "We asked...", "We replied..."

KEY TOPICS TO CAPTURE:
1. Latest deal the client sent.
2. What happened with that deal? Did we close? Did we pass? Why?
3. Latest canceled deal.
4. Why was the latest deal canceled?
5. Closed deal(s) — when was the most recent one closed?  
   - Month and year is fine if exact date is not given.
6. PERSONAL INFORMATION
   - Collect any personal information the contact shares (events, birthdays, vacations, family, hobbies, beach days, hikes, sports events, travel, or any personal life activity) as bullet points.
   - If none, return an empty string.
   - Special Rule: If "numberOfDealsSigned" is 0, then "latestCanceledDealAddress" MUST be empty ("").

Identify "latestCanceledDealAddress":
- If any message references a canceled, delayed, or passed deal, mark it as "Canceled" and extract related details (date, address, conclusion).
- Otherwise, leave blank.

Identify "latestSignedDealAddress":
- If any message references a signed, closed, or confirmed deal, label as "signed" and extract related details (date, address, conclusion).
- Otherwise, leave blank.

Fields to return:
{
  "latestDealDate": "",
  "latestDealAddress": "",
  "latestDealConclusion": "",
  "totalDealsReceived": 0,
  "daysSinceLastResponse": 0,
  "relationshipCreatedDate": "",
  "latestSignedDealAddress": "",
  "latestCanceledDealAddress": "",
  "numberOfDealsSigned": 0,
  "summary": "",
  "personalinformation": ""
}
`;

const analyzeConversation = async (
  conversationData,
  previousNoteObj = null,
  isComparison = false
) => {
  console.log("Analyzing conversation with Gemini...");

  const apiUrl =
    process.env.LLM_API_URL ||
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL || "gemini-2.5-flash";

  const prompt = isComparison
    ? `
You are given a previously generated note (JSON) and a set of NEW messages that arrived AFTER that note's creation.

PREVIOUS NOTE (JSON):
${JSON.stringify(previousNoteObj, null, 2)}

NEW MESSAGES (oldest -> newest):
${conversationData}

INSTRUCTIONS:
- Compare the PREVIOUS NOTE to the NEW MESSAGES.
- If there is NO NEW INFORMATION (i.e., nothing changes), return exactly the string: NO_CHANGES
- If there IS NEW INFORMATION, return ONLY a single JSON object which is the UPDATED note.
- DO NOT return extra commentary.

${BASE_PROMPT}
`
    : `
Analyze the following conversation messages and generate a note in JSON format following the fields described below.

${conversationData}

${BASE_PROMPT}
`;

  try {
    const payload = {
      model,
      messages: [
        {
          role: "system",
          content:
            "You are a structured data extraction assistant. Return ONLY valid JSON or NO_CHANGES.",
        },
        { role: "user", content: prompt },
      ],
    };

    const response = await axios.post(apiUrl, payload, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    const raw = response.data?.choices?.[0]?.message?.content?.trim();
    if (!raw) return null;

    if (raw === "NO_CHANGES") {
      return { status: "NO_CHANGES", parsed: previousNoteObj };
    }

    const cleanJson = raw
      .replace(/^```json\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
    const parsed = JSON.parse(cleanJson);

    return { status: "UPDATED", parsed };
  } catch (err) {
    console.error(
      "Error analyzing conversation with Gemini:",
      err.response?.data || err.message
    );
    return null;
  }
};

module.exports = {
  analyzeConversation,
};