const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const calculateDaysSinceLastResponse = (allMessages) => {
  const inboundMessages = allMessages.filter(
    (msg) => msg.direction === "inbound"
  );
  if (inboundMessages.length === 0) return 0;

  const latestInbound = inboundMessages.reduce((latest, msg) =>
    new Date(msg.dateAdded) > new Date(latest.dateAdded) ? msg : latest
  );

  const diffTime = Date.now() - new Date(latestInbound.dateAdded).getTime();
  return Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
};

const buildConversationData = (allMessages) => {
  const filteredMessages = allMessages.filter(
    (msg) => msg.body && msg.body.trim().split(/\s+/).length >= 3
  );

  if (filteredMessages.length === 0) {
    console.log("No valid messages (with 3+ words).");
    return null;
  }

  return filteredMessages
    .map((msg) => `[${msg.dateAdded}] (${msg.direction}) ${msg.body.trim()}`)
    .join("\n");
};

const formatGhlNoteHtml = (noteContent, daysSinceLastResponse) => {
  const personalInfoArray = Array.isArray(noteContent.personalinformation)
    ? noteContent.personalinformation
    : String(noteContent.personalinformation || "")
        .split("\n")
        .map((line) => line.replace(/^[-•*]\s*/, "").trim())
        .filter(Boolean);

  const personalInfoList =
    personalInfoArray.length > 0
      ? "<ul><li>" + personalInfoArray.join("</li><li>") + "</li></ul>"
      : "None";

  return `
<b>Latest Deal Date:</b> ${noteContent.latestDealDate || ""}  
<b>Latest Deal Address:</b> ${noteContent.latestDealAddress || ""}  
<b>Latest Deal Conclusion:</b> ${noteContent.latestDealConclusion || ""}  
<b>Total Deals Received:</b> ${noteContent.totalDealsReceived || 0}  
<b>Days Since Last Response:</b> ${daysSinceLastResponse || 0}  
<b>Relationship Created Date:</b> ${noteContent.relationshipCreatedDate || ""}  
<b>Latest Signed Deal Address:</b> ${noteContent.latestSignedDealAddress || ""}  
<b>Latest Canceled Deal Address:</b> ${noteContent.latestCanceledDealAddress || ""}  
<b>Number of Deals Signed:</b> ${noteContent.numberOfDealsSigned || 0}  
<b>Summary:</b> ${noteContent.summary || ""}
<b>Personal Information:</b> ${personalInfoList}
  `.trim();
};

module.exports = {
  sleep,
  calculateDaysSinceLastResponse,
  buildConversationData,
  formatGhlNoteHtml,
};