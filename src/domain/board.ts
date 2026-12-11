import settings from "../../config/board.settings.json";
import data from "../seed/tickets.json";

export type BoardSettings = { name: string; categories: string[] };
export type Company = { id: string; name: string };
export type Ticket = {
  id: string;
  company: string;
  subject: string;
  status: string;
  category: string;
  customer: { name: string; email: string };
  opened: string;
  updated: string;
  message: string;
  internalNote?: string;
};
export type BoardData = { companies: Company[]; statuses: string[]; tickets: Ticket[] };

export function loadBoard(): { settings: BoardSettings; data: BoardData } {
  return { settings, data };
}
