import { useState } from "react";

export default function AddTask({ token, onAdded }) {
  const [title, setTitle] = useState("");

  async function submit(e) {
    e.preventDefault();
    const r = await fetch("/api/tasks", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ title }),
    });
    if (r.ok) { onAdded(await r.json()); setTitle(""); }
  }

  return (
    <form onSubmit={submit}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />
      <button type="submit">Add task</button>
    </form>
  );
}
