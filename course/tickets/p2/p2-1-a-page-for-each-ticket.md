# A page for each ticket

From the support lead for Juniper Tiles and Orbit Bakery, to the board owner.

When we click a ticket we want to see everything about it on its own page, and how long it has been open.

## Acceptance criteria

1. Before you ask your assistant, write under "What I predicted" in `course/p2/p2.1.md` which file you think the ticket page will go in.
   Save and send the note. Replace `<why>` with your reason for the change.

   ```sh
   git add course/p2/p2.1.md
   git commit -m "<why>"
   git push origin main
   ```

2. Ask your assistant for a page for each ticket that opens from the board and shows the ticket and how long it has been open.
   Save and send the work with a message that says why.
   `git status` lists the files your assistant changed; the next three lines save and send all of them.

   ```sh
   git status
   git add -A
   git commit -m "<why>"
   git push origin main
   ```

3. On one ticket's page, find its subject, which comes from the data, and how long it has been open, which the code works out.
   Under "What happened", name the file and line behind each value in backticks, like `src/seed/tickets.json:12`.
   Change that ticket in the data to see what changes on the page, then put the data back exactly as it was.
4. Change one label on the ticket page by hand, in one file and one or two lines.
   Save and send it as in step 2, but add only that one file.
5. Finish your note, then save and send it as in step 1.
