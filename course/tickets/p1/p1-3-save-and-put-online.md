# Save the board and put it online

From the support lead for Juniper Tiles and Orbit Bakery, to the board owner.

We would like a link that opens the board. Choose categories that suit the requests we receive.

## Acceptance criteria

1. Put your board online: open https://vercel.com/new and sign in with GitHub. Choose **Import** next to your copy, change nothing, and press **Deploy**. (The first time, GitHub asks you to let the host see your repositories: allow it for your copy.)

   When it says "Deployed", press **Visit**. Paste that short link, ending in `.vercel.app`, in your note. The longer link that names your account opens only for you.

   **If the host asks you to verify your identity** with a code by email, do it. When you are back, the project may
   exist with no deployment, and pressing Deploy again says the name already exists. Do not make a new project:
   open the project and send your next commit (`git push origin main`). Each push to `main` puts the board online.

   **If a deployment says "Deployment Blocked" because the commit email could not be matched,** your last commit's
   email is not on your GitHub account. Your board stays online with its last version; nothing is lost. Run
   `git config user.email` and compare it with the email on your GitHub account. In a codespace this is set for you.
   Then make your next commit and push.

2. Under "What I predicted" in `course/p1/p1.3.md`, write what the live link will show after you send your categories.
   Save and send the note by hand. Replace `<why>` with your reason for the change.

   ```sh
   git add course/p1/p1.3.md
   git commit -m "<why>"
   git push origin main
   ```

3. Edit the categories in `config/board.settings.json` by hand. Keep every category your tickets already use, and add at least one of your own.
   Save and send just the settings file. Replace `<why>` with your reason for the change.

   ```sh
   git add config/board.settings.json
   git commit -m "<why>"
   git push origin main
   ```

4. Open your live link and check that your board's name shows and your new category appears in your board's list of categories.
5. Finish your note. Paste the live link under "What happened", then save and send the note the same way as in step 2.
