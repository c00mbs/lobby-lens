# Evidence Chains — the defining feature

Follow the check. Then read the law. Then show the chain — and its gaps.

Every Lobby Lens story is an Evidence Chain with five stations:

1. **Money** — who paid, how much, when, through which of the three channels
   (lobbying / campaigns & PACs / outside & dark money — never conflated).
2. **Access** — which lobbyists, committees, associations, or revolving-door
   relationships connect the money to the room where the decision lives.
3. **Policy** — the bill, rule, appropriation, or contract at stake.
4. **Action** — what the politician or agency actually did, from the record.
5. **Assessment** — what the chain establishes, and what remains unproven.

Rules (enforced in `src/evidence-chain.mjs`, tested, evaluated):

- A link is **documented** only with a summary and a source-record id.
  Unsourced claims downgrade automatically.
- Grades A/B/C/U describe chain completeness, never guilt.
- **A complete chain still does not prove influence, intent, or causation.**
  It justifies scrutiny and questions on the record.
- Causal language ("bought the vote", "in exchange for") is rejected by
  `validateChainText` — filings alone cannot carry it.
- Missing links are printed, not hidden. The gap is part of the story.
