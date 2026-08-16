import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/quizzes/$quizId")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/quizzes/$quizId/editor", params: { quizId: params.quizId }, replace: true });
  },
  component: () => null,
});
