import { createFileRoute } from "@tanstack/react-router";

import { StudentRequestPage } from "../components/student/StudentRequestPage";

export const Route = createFileRoute("/request")({
  component: StudentRequestPage,
});
