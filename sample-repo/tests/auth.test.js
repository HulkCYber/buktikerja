const request = require("supertest");
const app = require("../server/index");

describe("login", () => {
  it("rejects a badly formatted email", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "not-an-email", password: "12345678" });
    expect(res.status).toBe(400);
  });
});
