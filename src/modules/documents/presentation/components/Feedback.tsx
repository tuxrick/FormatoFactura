interface FeedbackProps {
  error: string | null;
  problems: string[];
}

/** An error from the server and, when it has them, the invalid fields. */
export function Feedback({ error, problems }: FeedbackProps) {
  if (!error) return null;
  return (
    <div role="alert" className="rounded-control bg-negative-bg px-3 py-2 text-negative-ink">
      <p>{error}</p>
      {problems.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
