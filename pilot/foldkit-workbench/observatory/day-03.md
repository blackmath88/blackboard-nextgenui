# Cyber December · Day 3 · Delegated enterprise AI

**Question.** Can a private interface hold a conversation with Microsoft 365 Copilot and show which facts the API actually supplies?

**Observed by the operator in Graph Explorer.** Creating a conversation with an empty JSON object succeeded. A synchronous message with a Europe/Zurich location hint returned an AI answer. The response included conversation state, turn count, timestamps, cards, attributions and sensitivity metadata. The difference between the two observed message timestamps was 2.088 seconds. This is a single timestamp interval. It does not measure browser latency, time to first token or an isolated model execution time.

**Identity and permission.** OpenID Connect identifies the account. OAuth grants a client scoped access on the user's behalf. Microsoft documents all seven delegated permissions as required for this beta endpoint. They cover sources Copilot can use for enterprise grounding. A permission grant does not establish which sources a particular turn used. A new application has its own registration, redirect URI and consent record.

**Renewal and responsibility.** The backend uses MSAL's account cache for silent acquisition and initiates a new interactive flow when needed. Microsoft authenticates the operator and enforces tenant access at Graph. Blackboard must independently protect its session, callback, CSRF state, conversation ownership and any displayed enterprise content. An absent label leaves classification unknown.

**Local experiments.** Deterministic conversations check fixture memory, reasoning, coding, JSON output and context injection. An SSE fixture checks replacement snapshots across byte boundaries. Provider tests cover validation, throttling, response redaction and failed identity checks. The comparison history is kept for the current session. No enterprise response, account identifier, source document or credential is part of this record.

**Open observations.** Business application sign-in, conditional access, live sync and streamed replies, label variation, quotas and charges still need tenant-specific evidence. Model identity is undocumented in the observed response. The integration targets Copilot Chat. No direct foundation-model inference was observed.

[Create](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/api/ai-services/chat/copilotroot-post-conversations) · [Chat](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/api/ai-services/chat/copilotconversation-chat) · [Streaming](https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/api/ai-services/chat/copilotconversation-chatoverstream)
