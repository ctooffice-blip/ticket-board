# When it breaks

From the support lead for Juniper Tiles and Orbit Bakery, to the board owner.

Our new support system sent an update. Two reports came in about the board. Use `course/p2/p2.3.md` to keep track of what you find.

1. If your board is running, stop it with Ctrl+C. Bring in the update with `npm run get-update -- p2.3`. It arrives in a commit of its own, just like a teammate's change. Then start your board with `npm run dev`.

2. **“The board does not start since the update.”** Read the error. What went wrong? Which file and line does it name? What did it expect there?

   Under “What I predicted”, write the file and line you think caused the error before you ask anyone. Run `npm run tutor -- on` and ask your assistant to explain the error. Fix it by hand and start the board again. Under “What happened”, record what you saw and which line you fixed.

   Save and send the fix. Replace `<file>` with the path you fixed and `<why>` with the reason for the change.

   ```sh
   git add -- "<file>"
   git commit -m "<why>"
   git push origin main
   ```

3. **“Two tickets that wait for the customer show the wrong words. They should say ‘Waiting for the customer to reply’.”** The data is right. Our new system uses a new code for that status. Follow one of those tickets through the function that decides the words, as you did in P2.2.

   Under “What I predicted”, name the file and line you think you need to change. Then ask your assistant in tutor mode to explain why the ticket shows those words. Fix the function by hand.

   Then run `npm test`. If a test still names the old code, it is part of this fix: change it to the new code (do not delete it), and save it in the same commit as the function.

   `npm test` may also show tests that were already failing before the update. They are not part of this fix: leave them for now. `npm run check -- p2.3` names any test this fix must repair.

   Check both tickets on the board and on their pages. Save and send this fix in its own commit. Use the paths of the function and the test you changed. If you changed only the function, use the one-file command in step 2.

   ```sh
   git add -- "<file>" "<test file>"
   git commit -m "<why>"
   git push origin main
   ```

4. Finish the note. For each report, include what you saw, the file and line you fixed, what your assistant explained and what you changed by hand. Run `npm run tutor -- off`, then save and send the note.

   ```sh
   git add course/p2/p2.3.md
   git commit -m "<why>"
   git push origin main
   ```
