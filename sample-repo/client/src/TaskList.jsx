import { useEffect, useState } from "react";

export default function TaskList({ token }) {
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/tasks", { headers: { authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setTasks)
      .catch(() => setError("Could not load tasks. Please log in again."));
  }, [token]);

  if (error) return <p role="alert">{error}</p>;
  return (
    <ul>
      {tasks.map((t) => (
        <li key={t.id}>{t.done ? "Done: " : ""}{t.title}</li>
      ))}
    </ul>
  );
}
