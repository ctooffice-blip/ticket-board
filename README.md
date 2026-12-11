# Your ticket board

Juniper Tiles and Orbit Bakery share a support desk. Your copy starts with the board name and a welcome line. In your first Training you build the board from twelve sample tickets.

Open your copy in a codespace. The packages and both assistants' editor extensions are already installed. On your computer, use Node 24 and run `npm install` once.

| Action | What to do |
| --- | --- |
| Start | Run `npm run dev` and open port 3000 in the Ports tab. When the board starts, a pop-up offers **Open in Browser**: press that one, not Make Public. If the port is busy, the board stops and suggests another port. Run the suggested command and open that port. |
| Stop | Press Ctrl+C in the terminal running the board. Stop your codespace when you finish. |
| Check | Run `npm run check -- p1.1`. Replace `p1.1` with the Training you want to check. The check reads your last commit. |
| Hand in | Run `npm run hand-in -- p1.1` with your page number. On P1.1 and P1.2 it saves your changes, sends them to GitHub and prints the link to your note. On P1.3 you type the commands yourself. |

For a hint, run `npm run tutor -- on`. Your assistant will explain and ask questions. Run `npm run tutor -- off` to let it edit again.

## File map

| What | Where |
| --- | --- |
| Board page | `app/page.tsx` |
| Board rules | `src/domain/` |
| Ticket data | `src/seed/tickets.json` |
| Board settings | `config/board.settings.json` |
| Styles | `app/board.css` |
| Tests | `tests/` |
| Assistant instructions | `AGENTS.md` and `CLAUDE.md` |
| Practice tickets | `course/tickets/p1/` |
| Your notes and time | `course/p1/` and `course/time-log.md` |
