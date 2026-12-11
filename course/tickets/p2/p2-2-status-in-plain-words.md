# Status in plain words

From the support lead for Juniper Tiles and Orbit Bakery, to the board owner.

A code like `waiting_on_customer` means little to most people. Agents read these words on the board now, and customers will read the same words on their own page later, so they must be true for both. On the board and on each ticket's page, show each ticket's status in the words below.

| Code | Words |
|---|---|
| `new` | Received |
| `open` | Being worked on |
| `waiting_on_customer` | Waiting for the customer to reply |
| `resolved` | Solved |
| `closed` | Done |

## Acceptance criteria

1. Ask your assistant for the change in this ticket, as one function that checks the status with one condition for each code, in order, and a last line for any other code. Ask it not to tell you what your tickets will show: you will predict that yourself. Do not run the board yet.
2. **Read before you run.** Open the code your assistant wrote that turns a status into words. Follow one status through it as the video shows. The status comes in, the conditions are checked from top to bottom, the first match decides, and the last line catches anything else.
   Under "What I predicted" in `course/p2/p2.2.md`, write down three tickets on your board by number and the words you expect each to show. Save and send only the note. Replace `<why>` with your reason.

   ```sh
   git add course/p2/p2.2.md
   git commit -m "<why>"
   git push origin main
   ```

3. Run the board and look at your three tickets. Save and send your assistant's work.

   ```sh
   git status
   git add -A
   git commit -m "<why>"
   git push origin main
   ```

   Under "What happened", name the file and line where the words are decided, like `src/domain/status.ts:3`, and write what your three tickets showed.
4. Add a status of your own by hand. Choose a new code using lowercase letters and underscores. Leave `waiting_for_part` for a later ticket. Add your code to `statuses` in `src/seed/tickets.json` and add its words where the assistant's code decides the words.
   To see it, set one ticket to your code, look at the board, then put that ticket back exactly as it was. Save and send the new status and its words in their own commit with a message that says why.
5. Finish your note. Save and send it as in step 2.
