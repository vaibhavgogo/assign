# All work: redesign

**Live:** https://vaibhavgogo.github.io/assign/
**Demo states:** `?data=empty` (no data) · `?data=x5` (250 items) · or use the "Demo" dropdown

## The 3 questions (10 am)
1. **What is late right now?**
2. **What is blocked, or waiting on the client?**
3. **What is due today or this week, and which of it is mine?**

## How each is answered in under 5 seconds
| Question | Answer |
|---|---|
| What is late? | "Overdue" count in the summary strip, and an Overdue group at the top of the list with "Xd late" on each item |
| What is blocked / waiting? | "Blocked" and "Waiting on client" counts, and their own groups right below Overdue |
| What is due soon, and what's mine? | "Due today" and "Due this week" counts, a "Due in the next 7 days" group, and an Owner filter |

## What I removed
- The flat 50-row list where every job looked identical.
- Done work as a visible part of the list: it is still there, but collapsed by default.
- Nothing else. No columns or fields were dropped: ID, title, client, brand, type, status,
  priority, owners and due date are all still shown for every job.

## What I grouped
Jobs are grouped by what needs action, in this order: Overdue → Blocked → Waiting on client →
Due in the next 7 days → Later → Done. An item sits in the first group that fits, so a job that
is both blocked and overdue appears once, under Overdue, with its status tag still saying
Blocked. Within a group, items are sorted by due date, then priority.

## What I moved
- Late and blocked work moved from "somewhere in the list" to the very top.
- Counts moved above the list so the answer is visible before any scrolling.
- Done work moved to the bottom and is collapsed.

## Why
A person at 10 am is deciding what to chase, not browsing. Ordering by urgency means the
first screen is the to-do list. Counts give the answer to "how bad is it" in a glance, and the
groups tell them where to look. I kept every field so nothing the person needs is lost; I only
changed order, grouping and what is collapsed.

## Filters, themes, devices
- Search, client, status and owner filters all work on the real data in `data/`.
- Light and dark themes (follows the system setting; toggle is remembered).
- Phone layout turns table rows into cards. Tested on a real phone.
- Three states: normal, empty (no data, with a message), and 5× data.

## Decisions and trade-offs
- Summary counts are per item state, so a blocked-and-overdue job counts in both "Overdue"
  and "Blocked" but is listed once.
- Date logic uses the `today` value in the data file, not the browser's date, so the
  demo stays consistent.

## How I used AI
I used Claude to ... (be specific: e.g. discuss the 3 questions, draft the grouping logic
and CSS, and debug; I reviewed and changed ... myself.)

## Run locally
python -m http.server 8000, then open http://localhost:8000