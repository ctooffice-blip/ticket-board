import settings from "../config/board.settings.json";
import "./board.css";

export const metadata = { title: settings.name };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
