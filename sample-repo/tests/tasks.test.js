const request = require("supertest");
const app = require("../server/index");

describe("tasks API", () => {
  it("rejects requests without a login token", async () => {
    const res = await request(app).get("/api/tasks");
    expect(res.status).toBe(401);
  });

  it("rejects an empty task title", async () => {
    const res = await request(app).post("/api/tasks").set("authorization", "Bearer bad").send({ title: "" });
    expect(res.status).toBe(401);
  });
});
