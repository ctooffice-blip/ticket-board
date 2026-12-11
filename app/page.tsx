import { loadBoard } from "../src/domain/board";

export default function Page() {
  const { settings } = loadBoard();
  return (
    <main>
      <h1>{settings.name}</h1>
      <p>Nothing here yet. In your first Training you ask your assistant to build the board.</p>
    </main>
  );
}
