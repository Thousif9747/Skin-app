const http = require("http");
const post = JSON.stringify({
  drugId: "f2e1fec0-2149-474c-9119-9f5ddd2403f8",
  rashTypeId: "d1c40853-17ac-4788-b5ab-d0d1cc13f363",
  systemicSymptoms: ["fever", "eosinophilia"],
  duration: 7,
  drugStartDate: "2024-01-01",
  rashOnsetDate: "2024-01-10",
});
const req = http.request(
  { hostname: "localhost", port: 3001, path: "/api/assess", method: "POST", headers: { "Content-Type": "application/json", "Content-Length": post.length } },
  (r) => {
    let d = "";
    r.on("data", (c) => (d += c));
    r.on("end", () => {
      const j = JSON.parse(d);
      console.log("Result:", j.probabilityLabel, j.probabilityScore, "| Latency:", j.latencyDays);
      console.log("Chronology:", j.chronologyNote);
      console.log("Systemic:", j.systemicNote);
    });
  }
);
req.write(post);
req.end();
