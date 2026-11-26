import { createFileRoute } from "@tanstack/react-router";

import { BoardApp } from "../components/board/Board";

export const Route = createFileRoute("/board")({
  component: BoardApp,
});
